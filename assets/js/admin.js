/**
 * Montajes Sur - Panel de Administración
 * Lógica de Autenticación, Gestión de Trabajos (CRUD), Subida a Storage y Configuración
 */

document.addEventListener('DOMContentLoaded', async () => {
    const utils = window.MontajesSur || {
        WHATSAPP_OFICIAL: '5491166340462',
        FALLBACK_IMAGE: 'IMG/hero-horno.jpg',
        escapeHtml: (v) => String(v ?? ''),
        sanitizeUrl: (u, fb) => u || fb,
        normalizarWhatsApp: (n) => n || '5491166340462',
        extraerFotosTrabajo: (t) => (Array.isArray(t?.imagenes) && t.imagenes.length ? t.imagenes : [t?.imagen_url || 'IMG/hero-horno.jpg'])
    };

    // 1. VERIFICAR QUE SUPABASE ESTÉ DISPONIBLE
    if (!window.supabaseClient) {
        alert('Error: No se pudo conectar con Supabase. Verificá tu conexión a internet.');
        return;
    }

    const sb = window.supabaseClient;

    // 2. CONTROL DE SESIÓN: Si no está logueado, redirigir al login
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
        window.location.href = 'login.html';
        return;
    }

    const userEmailSpan = document.getElementById('user-email');
    if (userEmailSpan && session.user) {
        userEmailSpan.textContent = session.user.email;
    }

    sb.auth.onAuthStateChange((_event, newSession) => {
        if (!newSession) {
            window.location.href = 'login.html';
        }
    });

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await sb.auth.signOut();
            window.location.href = 'login.html';
        });
    }

    // 3. NAVEGACIÓN POR PESTAÑAS
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-tab');

            tabBtns.forEach((b) => {
                b.classList.remove('active');
                b.setAttribute('aria-selected', 'false');
            });
            tabContents.forEach((c) => c.classList.remove('active'));

            btn.classList.add('active');
            btn.setAttribute('aria-selected', 'true');
            const targetContent = document.getElementById(targetId);
            if (targetContent) targetContent.classList.add('active');
        });
    });

    // Notificaciones flotantes (Toast) sin colisión de temporizadores
    let toastTimer = null;
    function showToast(message) {
        const toast = document.getElementById('toast');
        const toastMsg = document.getElementById('toast-message');
        if (!toast || !toastMsg) return;

        clearTimeout(toastTimer);
        toastMsg.textContent = message;
        toast.classList.add('show');
        toastTimer = setTimeout(() => {
            toast.classList.remove('show');
        }, 3500);
    }

    // =========================================================================
    // 4. GESTIÓN DE TRABAJOS (LISTAR, CREAR, EDITAR, ELIMINAR)
    // =========================================================================
    const jobsContainer = document.getElementById('jobs-container');
    const jobModal = document.getElementById('job-modal');
    const jobForm = document.getElementById('job-form');
    const modalTitle = document.getElementById('modal-title');
    const jobModalError = document.getElementById('job-modal-error');
    const fileDropArea = document.getElementById('file-drop-area');
    const jobFileInput = document.getElementById('job-file-input');
    const jobImageUrlInput = document.getElementById('job-image-url');
    const addUrlPhotoBtn = document.getElementById('add-url-photo-btn');
    const imageThumbnailsGrid = document.getElementById('image-thumbnails-grid');
    const photosCounter = document.getElementById('photos-counter');

    let currentPhotos = []; // { type: 'file' | 'url', file?, url?, preview }

    function revokePhotoBlob(photo) {
        if (photo && photo.type === 'file' && photo.preview && photo.preview.startsWith('blob:')) {
            URL.revokeObjectURL(photo.preview);
        }
    }

    function clearCurrentPhotos() {
        currentPhotos.forEach(revokePhotoBlob);
        currentPhotos = [];
    }

    function showJobError(message) {
        if (!jobModalError) return;
        jobModalError.textContent = message;
        jobModalError.hidden = false;
        jobModalError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function hideJobError() {
        if (jobModalError) jobModalError.hidden = true;
    }

    function renderThumbnails() {
        if (!imageThumbnailsGrid || !photosCounter) return;

        photosCounter.textContent = `${currentPhotos.length} / 10 fotos seleccionadas`;
        photosCounter.style.color = currentPhotos.length >= 10
            ? 'var(--color-warning)'
            : 'var(--color-accent-blue-light)';

        if (currentPhotos.length === 0) {
            imageThumbnailsGrid.innerHTML = '';
            return;
        }

        imageThumbnailsGrid.innerHTML = currentPhotos.map((photo, index) => {
            const isCover = index === 0;
            const src = utils.escapeHtml(utils.sanitizeUrl(photo.preview || photo.url, utils.FALLBACK_IMAGE));
            return `
                <div class="thumb-item ${isCover ? 'cover-photo' : ''}">
                    <img src="${src}" alt="Foto ${index + 1}" onerror="this.onerror=null;this.src='${utils.FALLBACK_IMAGE}'">
                    ${isCover ? '<div class="cover-badge">Portada</div>' : ''}
                    <button type="button" class="thumb-remove-btn" data-index="${index}" aria-label="Eliminar foto ${index + 1}" title="Eliminar foto">&times;</button>
                </div>
            `;
        }).join('');

        imageThumbnailsGrid.querySelectorAll('.thumb-remove-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const idx = parseInt(btn.getAttribute('data-index'), 10);
                if (Number.isNaN(idx) || !currentPhotos[idx]) return;
                revokePhotoBlob(currentPhotos[idx]);
                currentPhotos.splice(idx, 1);
                renderThumbnails();
            });
        });
    }

    function addFilesToQueue(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;

        for (const file of files) {
            if (currentPhotos.length >= 10) {
                alert('Podés agregar hasta 10 fotos por trabajo.');
                break;
            }
            if (!file.type || !file.type.startsWith('image/')) {
                alert(`El archivo "${file.name}" no es una imagen válida.`);
                continue;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert(`La imagen "${file.name}" supera los 5MB.`);
                continue;
            }
            currentPhotos.push({
                type: 'file',
                file,
                preview: URL.createObjectURL(file)
            });
        }

        renderThumbnails();
    }

    /**
     * Cargar y renderizar los trabajos en el panel
     * Ordenados del más NUEVO al más VIEJO (created_at DESC)
     */
    async function loadAdminJobs() {
        if (!jobsContainer) return;
        jobsContainer.innerHTML = `
            <div class="empty-state full-span">
                <div class="spinner spinner-mb"></div>
                <p>Cargando trabajos...</p>
            </div>
        `;

        try {
            const { data: trabajos, error } = await sb
                .from('trabajos')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (!trabajos || trabajos.length === 0) {
                jobsContainer.innerHTML = `
                    <div class="empty-state full-span">
                        <p class="empty-state-title">Aún no hay trabajos registrados.</p>
                        <p class="empty-state-sub">Hacé clic en <strong>"Nuevo Trabajo"</strong> para agregar el primero.</p>
                    </div>
                `;
                return;
            }

            jobsContainer.innerHTML = trabajos.map((job) => {
                const fotos = utils.extraerFotosTrabajo(job);
                const coverImg = utils.escapeHtml(fotos[0]);
                const totalFotos = fotos.length;
                const safeId = utils.escapeHtml(job.id);
                const safeTitle = utils.escapeHtml(job.titulo || 'Sin título');
                const safeDesc = utils.escapeHtml(job.descripcion || 'Sin descripción adicional.');

                return `
                    <div class="job-admin-card" data-id="${safeId}">
                        <div class="job-card-thumb-wrapper">
                            <img src="${coverImg}" alt="${safeTitle}" class="job-card-thumb" loading="lazy" decoding="async" onerror="this.onerror=null;this.src='${utils.FALLBACK_IMAGE}'">
                            <span class="photos-badge">📷 ${totalFotos} ${totalFotos === 1 ? 'foto' : 'fotos'}</span>
                        </div>
                        <div class="job-admin-card-body">
                            <h3 class="job-card-title">${safeTitle}</h3>
                            <p class="job-card-desc">${safeDesc}</p>
                            <div class="job-card-actions">
                                <button type="button" class="btn-edit-outline edit-job-btn" data-id="${safeId}">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                    </svg>
                                    <span>Editar</span>
                                </button>
                                <button type="button" class="btn-danger-outline delete-job-btn" data-id="${safeId}">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    </svg>
                                    <span>Eliminar</span>
                                </button>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            jobsContainer.querySelectorAll('.edit-job-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    const job = trabajos.find((j) => String(j.id) === String(id));
                    if (job) openEditModal(job);
                });
            });

            jobsContainer.querySelectorAll('.delete-job-btn').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    const id = btn.getAttribute('data-id');
                    const job = trabajos.find((j) => String(j.id) === String(id));
                    const title = job ? job.titulo : '';
                    if (confirm(`¿Estás seguro de que querés eliminar el trabajo "${title}"?`)) {
                        await deleteJob(id);
                    }
                });
            });
        } catch (err) {
            console.error('Error cargando trabajos:', err);
            jobsContainer.innerHTML = `<div class="empty-state full-span empty-state-error">Error al cargar trabajos: ${utils.escapeHtml(err.message)}</div>`;
        }
    }

    // Selección y arrastrar-soltar de múltiples archivos (hasta 10 fotos)
    if (fileDropArea && jobFileInput) {
        fileDropArea.addEventListener('click', () => jobFileInput.click());
        fileDropArea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                jobFileInput.click();
            }
        });

        fileDropArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileDropArea.classList.add('is-dragover');
        });

        fileDropArea.addEventListener('dragleave', () => {
            fileDropArea.classList.remove('is-dragover');
        });

        fileDropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            fileDropArea.classList.remove('is-dragover');
            if (e.dataTransfer && e.dataTransfer.files) {
                addFilesToQueue(e.dataTransfer.files);
            }
        });

        jobFileInput.addEventListener('change', (e) => {
            addFilesToQueue(e.target.files);
            jobFileInput.value = '';
        });
    }

    // Agregar foto por URL con validación
    if (addUrlPhotoBtn && jobImageUrlInput) {
        addUrlPhotoBtn.addEventListener('click', () => {
            const rawUrl = jobImageUrlInput.value.trim();
            if (!rawUrl) return;

            if (currentPhotos.length >= 10) {
                alert('Podés agregar hasta 10 fotos por trabajo.');
                return;
            }

            const safeUrl = utils.sanitizeUrl(rawUrl, '');
            if (!safeUrl || !/^https?:\/\//i.test(safeUrl)) {
                showJobError('Ingresá una URL válida que comience con http:// o https://');
                return;
            }

            hideJobError();
            currentPhotos.push({
                type: 'url',
                url: safeUrl,
                preview: safeUrl
            });

            jobImageUrlInput.value = '';
            renderThumbnails();
        });
    }

    function openModalBase() {
        hideJobError();
        jobModal.classList.add('active');
        jobModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        jobModal.classList.remove('active');
        jobModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        clearCurrentPhotos();
    }

    const openNewJobBtn = document.getElementById('open-new-job-modal-btn');
    if (openNewJobBtn) {
        openNewJobBtn.addEventListener('click', () => {
            clearCurrentPhotos();
            jobForm.reset();
            document.getElementById('job-id').value = '';
            document.getElementById('job-order').value = '1';
            renderThumbnails();
            modalTitle.textContent = 'Nuevo Trabajo';
            openModalBase();
        });
    }

    function openEditModal(job) {
        clearCurrentPhotos();
        jobForm.reset();
        document.getElementById('job-id').value = job.id;
        document.getElementById('job-title').value = job.titulo || '';
        document.getElementById('job-desc').value = job.descripcion || '';
        document.getElementById('job-order').value = job.orden || 1;

        const fotos = utils.extraerFotosTrabajo(job);
        currentPhotos = fotos.map((url) => ({
            type: 'url',
            url,
            preview: url
        }));

        renderThumbnails();
        modalTitle.textContent = 'Editar Trabajo';
        openModalBase();
    }

    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalCancelBtn = document.getElementById('modal-cancel-btn');
    if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);
    if (modalCancelBtn) modalCancelBtn.addEventListener('click', closeModal);
    if (jobModal) {
        jobModal.addEventListener('click', (e) => {
            if (e.target === jobModal) closeModal();
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && jobModal && jobModal.classList.contains('active')) {
            closeModal();
        }
    });

    // Guardar trabajo (Crear o Actualizar con hasta 10 fotos)
    if (jobForm) {
        jobForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideJobError();

            const saveBtn = document.getElementById('save-job-btn');
            const saveText = document.getElementById('save-job-text');
            const saveSpinner = document.getElementById('save-job-spinner');

            const id = document.getElementById('job-id').value;
            const titulo = document.getElementById('job-title').value.trim();
            const descripcion = document.getElementById('job-desc').value.trim();
            const orden = parseInt(document.getElementById('job-order').value, 10) || 1;

            if (!titulo) {
                showJobError('Por favor ingresá un título para el trabajo.');
                return;
            }

            if (currentPhotos.length === 0) {
                showJobError('Por favor agregá al menos una foto para el trabajo.');
                return;
            }

            saveBtn.disabled = true;
            saveSpinner.hidden = false;
            saveText.textContent = 'Guardando...';

            try {
                const finalImageUrls = [];

                for (let i = 0; i < currentPhotos.length; i++) {
                    const photo = currentPhotos[i];

                    if (photo.type === 'file' && photo.file) {
                        saveText.textContent = `Subiendo foto ${i + 1}/${currentPhotos.length}...`;
                        const nameParts = photo.file.name.split('.');
                        const rawExt = nameParts.length > 1 ? nameParts.pop().toLowerCase().replace(/[^a-z0-9]/g, '') : '';
                        const fileExt = rawExt || 'jpg';
                        const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
                        const filePath = `trabajos/${fileName}`;

                        const { error: uploadError } = await sb.storage
                            .from('imagenes-trabajos')
                            .upload(filePath, photo.file, {
                                cacheControl: '3600',
                                upsert: false
                            });

                        if (uploadError) throw uploadError;

                        const { data: { publicUrl } } = sb.storage
                            .from('imagenes-trabajos')
                            .getPublicUrl(filePath);

                        finalImageUrls.push(publicUrl);
                    } else if (photo.url) {
                        finalImageUrls.push(photo.url);
                    }
                }

                const coverImage = finalImageUrls[0] || utils.FALLBACK_IMAGE;

                if (id) {
                    const { error } = await sb
                        .from('trabajos')
                        .update({
                            titulo,
                            descripcion,
                            orden,
                            imagen_url: coverImage,
                            imagenes: finalImageUrls
                        })
                        .eq('id', id);

                    if (error) throw error;
                    showToast('Trabajo actualizado exitosamente');
                } else {
                    const { error } = await sb
                        .from('trabajos')
                        .insert([{
                            titulo,
                            descripcion,
                            orden,
                            imagen_url: coverImage,
                            imagenes: finalImageUrls,
                            activo: true,
                            created_at: new Date().toISOString()
                        }]);

                    if (error) throw error;
                    showToast('Nuevo trabajo agregado en primer lugar');
                }

                closeModal();
                await loadAdminJobs();
            } catch (err) {
                console.error('Error guardando trabajo:', err);
                showJobError('Error: ' + err.message);
            } finally {
                saveBtn.disabled = false;
                saveText.textContent = 'Guardar Trabajo';
                saveSpinner.hidden = true;
            }
        });
    }

    async function deleteJob(id) {
        try {
            const { error } = await sb
                .from('trabajos')
                .delete()
                .eq('id', id);

            if (error) throw error;
            showToast('Trabajo eliminado correctamente');
            await loadAdminJobs();
        } catch (err) {
            console.error('Error al eliminar:', err);
            alert('Error al eliminar el trabajo: ' + err.message);
        }
    }

    // =========================================================================
    // 5. GESTIÓN DE CONFIGURACIÓN Y DATOS DE CONTACTO
    // =========================================================================
    const configForm = document.getElementById('config-form');
    const configAlert = document.getElementById('config-alert');

    async function loadAdminConfig() {
        if (!configForm) return;

        try {
            const { data: config, error } = await sb
                .from('configuracion')
                .select('*')
                .eq('id', 1)
                .single();

            if (error && error.code !== 'PGRST116') throw error;

            if (config) {
                document.getElementById('cfg-whatsapp').value = utils.normalizarWhatsApp(config.whatsapp_numero);
                document.getElementById('cfg-email').value = config.email_contacto || '';
                document.getElementById('cfg-telefono').value = config.telefono_contacto || '';
                document.getElementById('cfg-cobertura').value = config.cobertura_texto || '';
                document.getElementById('cfg-banner-desc').value = config.texto_banner || '';
            }
        } catch (err) {
            console.error('Error cargando configuración:', err);
        }
    }

    if (configForm) {
        configForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (configAlert) configAlert.hidden = true;

            const saveBtn = document.getElementById('save-config-btn');
            const saveText = document.getElementById('save-config-text');
            const saveSpinner = document.getElementById('save-config-spinner');

            const rawWhatsApp = document.getElementById('cfg-whatsapp').value.trim();
            const whatsapp_numero = utils.normalizarWhatsApp(rawWhatsApp);
            const email_contacto = document.getElementById('cfg-email').value.trim();
            const telefono_contacto = document.getElementById('cfg-telefono').value.trim();
            const cobertura_texto = document.getElementById('cfg-cobertura').value.trim();
            const texto_banner = document.getElementById('cfg-banner-desc').value.trim();

            saveBtn.disabled = true;
            saveSpinner.hidden = false;
            saveText.textContent = 'Guardando...';

            try {
                const { error } = await sb
                    .from('configuracion')
                    .upsert({
                        id: 1,
                        whatsapp_numero,
                        email_contacto,
                        telefono_contacto,
                        cobertura_texto,
                        texto_banner,
                        updated_at: new Date().toISOString()
                    });

                if (error) throw error;
                document.getElementById('cfg-whatsapp').value = whatsapp_numero;
                showToast('Datos de contacto actualizados correctamente');
            } catch (err) {
                console.error('Error guardando configuración:', err);
                if (configAlert) {
                    configAlert.textContent = 'Error: ' + err.message;
                    configAlert.hidden = false;
                }
            } finally {
                saveBtn.disabled = false;
                saveText.textContent = 'Guardar Cambios';
                saveSpinner.hidden = true;
            }
        });
    }

    // Iniciar carga de datos en paralelo al abrir el panel
    Promise.allSettled([
        loadAdminJobs(),
        loadAdminConfig()
    ]);
});
