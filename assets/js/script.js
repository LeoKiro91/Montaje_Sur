/**
 * Montajes Sur - Hornos Industriales
 * Lógica JavaScript Vanilla: Navegación, Menú Móvil, Supabase y Visor Lightbox
 */

document.addEventListener('DOMContentLoaded', () => {
    const utils = window.MontajesSur || {
        WHATSAPP_OFICIAL: '5491166340462',
        FALLBACK_IMAGE: 'IMG/hero-horno.jpg',
        escapeHtml: (v) => String(v ?? ''),
        sanitizeUrl: (u, fb) => u || fb,
        normalizarWhatsApp: (n) => n || '5491166340462',
        extraerFotosTrabajo: (t) => (Array.isArray(t?.imagenes) && t.imagenes.length ? t.imagenes : [t?.imagen_url || 'IMG/hero-horno.jpg'])
    };

    const hamburgerBtn = document.getElementById('hamburger-btn');
    const navMenu = document.getElementById('nav-menu');
    const navOverlay = document.getElementById('nav-overlay');
    const navLinks = document.querySelectorAll('.nav-link');
    const siteHeader = document.querySelector('.site-header');
    const lightboxModal = document.getElementById('lightbox-modal');

    // Sincronización unificada del bloqueo de scroll del body
    function syncBodyScrollLock() {
        const menuOpen = navMenu && navMenu.classList.contains('is-open');
        const lightboxOpen = lightboxModal && lightboxModal.classList.contains('is-open');
        document.body.style.overflow = (menuOpen || lightboxOpen) ? 'hidden' : '';
    }

    // =========================================================================
    // 1. MENÚ MÓVIL HAMBURGUESA Y OVERLAY
    // =========================================================================
    function closeMobileMenu() {
        if (!navMenu || !navMenu.classList.contains('is-open')) return;
        navMenu.classList.remove('is-open');
        if (hamburgerBtn) {
            hamburgerBtn.classList.remove('is-active');
            hamburgerBtn.setAttribute('aria-expanded', 'false');
        }
        if (navOverlay) navOverlay.classList.remove('is-active');
        syncBodyScrollLock();
    }

    if (hamburgerBtn && navMenu) {
        hamburgerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = navMenu.classList.toggle('is-open');
            hamburgerBtn.classList.toggle('is-active', isOpen);
            hamburgerBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            if (navOverlay) navOverlay.classList.toggle('is-active', isOpen);
            syncBodyScrollLock();
        });

        if (navOverlay) {
            navOverlay.addEventListener('click', closeMobileMenu);
        }

        // Cerrar drawer automáticamente si la pantalla pasa a modo escritorio
        const desktopMq = window.matchMedia('(min-width: 961px)');
        const onViewportChange = (ev) => {
            if (ev.matches) closeMobileMenu();
        };
        if (desktopMq.addEventListener) {
            desktopMq.addEventListener('change', onViewportChange);
        } else if (desktopMq.addListener) {
            desktopMq.addListener(onViewportChange);
        }
    }

    // =========================================================================
    // 2. HEADER SCROLL Y NAVEGACIÓN ACTIVA SINCRONIZADA
    // =========================================================================
    const sectionIds = ['inicio', 'servicios', 'nosotros', 'trabajos', 'contacto'];
    let isClickScrolling = false;
    let scrollEndTimer = null;
    let safetyScrollTimer = null;
    let activeScrollEndListener = null;

    function updateHeaderStyle() {
        if (!siteHeader) return;
        siteHeader.classList.toggle('is-scrolled', window.scrollY > 40);
    }

    function setActiveLink(sectionId) {
        navLinks.forEach((link) => {
            const href = link.getAttribute('href');
            if (href === `#${sectionId}`) {
                link.classList.add('active');
            } else if (href && href.startsWith('#')) {
                link.classList.remove('active');
            }
        });
    }

    function highlightActiveLink() {
        if (isClickScrolling) return;

        const scrollY = window.scrollY || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const docHeight = document.documentElement.scrollHeight;

        if (scrollY < 60) {
            setActiveLink('inicio');
            return;
        }

        if (windowHeight + scrollY >= docHeight - 90) {
            setActiveLink('contacto');
            return;
        }

        const headerHeight = siteHeader ? siteHeader.offsetHeight : 80;
        const threshold = headerHeight + 110;
        let currentActiveId = 'inicio';

        for (const id of sectionIds) {
            const section = document.getElementById(id);
            if (!section) continue;
            if (section.getBoundingClientRect().top <= threshold) {
                currentActiveId = id;
            }
        }

        setActiveLink(currentActiveId);
    }

    function cleanupScrollLock() {
        isClickScrolling = false;
        clearTimeout(scrollEndTimer);
        clearTimeout(safetyScrollTimer);
        if (activeScrollEndListener) {
            window.removeEventListener('scroll', activeScrollEndListener);
            activeScrollEndListener = null;
        }
    }

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', function (e) {
            const targetId = this.getAttribute('href');
            if (!targetId || targetId === '#') return;

            const targetElement = document.querySelector(targetId);
            if (!targetElement) return;

            e.preventDefault();
            closeMobileMenu();

            const sectionId = targetId.slice(1);
            setActiveLink(sectionId);

            cleanupScrollLock();
            isClickScrolling = true;

            const headerHeight = siteHeader ? siteHeader.offsetHeight : 80;
            let targetScrollTop = 0;

            if (targetId !== '#inicio') {
                targetScrollTop = targetElement.getBoundingClientRect().top + window.scrollY - (headerHeight - 2);
            }

            const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            const finalScroll = Math.min(Math.max(0, targetScrollTop), maxScroll);

            window.scrollTo({
                top: finalScroll,
                behavior: 'smooth'
            });

            if (history.pushState) {
                history.pushState(null, '', targetId);
            }

            activeScrollEndListener = () => {
                clearTimeout(scrollEndTimer);
                scrollEndTimer = setTimeout(() => {
                    cleanupScrollLock();
                    highlightActiveLink();
                }, 120);
            };
            window.addEventListener('scroll', activeScrollEndListener, { passive: true });

            safetyScrollTimer = setTimeout(() => {
                cleanupScrollLock();
                highlightActiveLink();
            }, 900);
        });
    });

    let scrollTicking = false;
    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            window.requestAnimationFrame(() => {
                updateHeaderStyle();
                highlightActiveLink();
                scrollTicking = false;
            });
            scrollTicking = true;
        }
    }, { passive: true });

    updateHeaderStyle();
    highlightActiveLink();

    // =========================================================================
    // 3. VISOR MODAL (LIGHTBOX) CON SOPORTE DE TECLADO Y GESTOS TÁCTILES
    // =========================================================================
    const lightboxImg = document.getElementById('lightbox-current-img');
    const lightboxImgWrap = document.getElementById('lightbox-img-wrap');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxDesc = document.getElementById('lightbox-desc');
    const lightboxCounter = document.getElementById('lightbox-counter');
    const lightboxThumbsStrip = document.getElementById('lightbox-thumbs-strip');
    const lightboxCloseBtn = document.getElementById('lightbox-close-btn');
    const lightboxPrevBtn = document.getElementById('lightbox-prev-btn');
    const lightboxNextBtn = document.getElementById('lightbox-next-btn');

    let trabajosCargados = [];
    let currentJobPhotos = [];
    let currentPhotoIndex = 0;
    let lastFocusedElement = null;

    function renderizarMiniaturasLightbox() {
        if (!lightboxThumbsStrip) return;
        lightboxThumbsStrip.innerHTML = '';

        if (currentJobPhotos.length <= 1) {
            lightboxThumbsStrip.style.display = 'none';
            return;
        }

        lightboxThumbsStrip.style.display = 'flex';
        const fragment = document.createDocumentFragment();

        currentJobPhotos.forEach((url, i) => {
            const thumb = document.createElement('img');
            thumb.src = url;
            thumb.alt = `Miniatura ${i + 1}`;
            thumb.className = 'lightbox-strip-thumb' + (i === currentPhotoIndex ? ' active' : '');
            thumb.loading = 'lazy';
            thumb.decoding = 'async';
            thumb.addEventListener('error', () => {
                thumb.src = utils.FALLBACK_IMAGE;
            }, { once: true });
            thumb.addEventListener('click', () => {
                currentPhotoIndex = i;
                actualizarFotoLightbox();
            });
            fragment.appendChild(thumb);
        });

        lightboxThumbsStrip.appendChild(fragment);
    }

    function actualizarFotoLightbox() {
        if (!currentJobPhotos.length || !lightboxImg) return;

        const currentUrl = currentJobPhotos[currentPhotoIndex];
        lightboxImg.src = currentUrl;
        lightboxImg.alt = `${lightboxTitle?.textContent || 'Trabajo realizado'} - Foto ${currentPhotoIndex + 1}`;

        if (lightboxCounter) {
            lightboxCounter.textContent = `${currentPhotoIndex + 1} / ${currentJobPhotos.length}`;
        }

        const hasMultiple = currentJobPhotos.length > 1;
        if (lightboxPrevBtn) lightboxPrevBtn.style.display = hasMultiple ? 'flex' : 'none';
        if (lightboxNextBtn) lightboxNextBtn.style.display = hasMultiple ? 'flex' : 'none';

        if (hasMultiple && lightboxThumbsStrip) {
            const thumbs = lightboxThumbsStrip.querySelectorAll('.lightbox-strip-thumb');
            thumbs.forEach((thumb, i) => {
                const isActive = i === currentPhotoIndex;
                thumb.classList.toggle('active', isActive);
                if (isActive) {
                    thumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                }
            });
        }
    }

    function abrirLightbox(jobIndex, triggerEl = null) {
        const job = trabajosCargados[jobIndex];
        if (!job || !lightboxModal) return;

        lastFocusedElement = triggerEl || document.activeElement;
        currentJobPhotos = utils.extraerFotosTrabajo(job);
        currentPhotoIndex = 0;

        if (lightboxTitle) lightboxTitle.textContent = job.titulo || 'Trabajo realizado';
        if (lightboxDesc) {
            lightboxDesc.textContent = job.descripcion || '';
            lightboxDesc.style.display = job.descripcion ? 'block' : 'none';
        }

        renderizarMiniaturasLightbox();
        actualizarFotoLightbox();

        lightboxModal.classList.add('is-open');
        lightboxModal.setAttribute('aria-hidden', 'false');
        syncBodyScrollLock();

        if (lightboxCloseBtn) lightboxCloseBtn.focus();
    }

    function cerrarLightbox() {
        if (!lightboxModal || !lightboxModal.classList.contains('is-open')) return;
        lightboxModal.classList.remove('is-open');
        lightboxModal.setAttribute('aria-hidden', 'true');
        syncBodyScrollLock();

        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
        }
        lastFocusedElement = null;
    }

    function fotoAnterior() {
        if (currentJobPhotos.length <= 1) return;
        currentPhotoIndex = (currentPhotoIndex - 1 + currentJobPhotos.length) % currentJobPhotos.length;
        actualizarFotoLightbox();
    }

    function fotoSiguiente() {
        if (currentJobPhotos.length <= 1) return;
        currentPhotoIndex = (currentPhotoIndex + 1) % currentJobPhotos.length;
        actualizarFotoLightbox();
    }

    if (lightboxImg) {
        lightboxImg.addEventListener('error', () => {
            if (lightboxImg.getAttribute('src') && !lightboxImg.getAttribute('src').endsWith(utils.FALLBACK_IMAGE)) {
                lightboxImg.src = utils.FALLBACK_IMAGE;
            }
        });
    }

    if (lightboxCloseBtn) lightboxCloseBtn.addEventListener('click', cerrarLightbox);
    if (lightboxPrevBtn) lightboxPrevBtn.addEventListener('click', fotoAnterior);
    if (lightboxNextBtn) lightboxNextBtn.addEventListener('click', fotoSiguiente);

    if (lightboxModal) {
        lightboxModal.addEventListener('click', (e) => {
            if (e.target === lightboxModal) cerrarLightbox();
        });
    }

    // Gestos táctiles (swipe) en móvil dentro del visor
    if (lightboxImgWrap) {
        let touchStartX = 0;
        let touchStartY = 0;

        lightboxImgWrap.addEventListener('touchstart', (e) => {
            if (e.touches.length !== 1) return;
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        }, { passive: true });

        lightboxImgWrap.addEventListener('touchend', (e) => {
            if (e.changedTouches.length !== 1) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            const dy = e.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) fotoSiguiente();
                else fotoAnterior();
            }
        }, { passive: true });
    }

    // Atajos globales de teclado (ESC y flechas)
    document.addEventListener('keydown', (e) => {
        if (lightboxModal && lightboxModal.classList.contains('is-open')) {
            if (e.key === 'Escape') cerrarLightbox();
            else if (e.key === 'ArrowLeft') fotoAnterior();
            else if (e.key === 'ArrowRight') fotoSiguiente();
            return;
        }
        if (e.key === 'Escape') {
            closeMobileMenu();
        }
    });

    // Conectar interactividad a las tarjetas de galería (estáticas o dinámicas)
    function vincularTarjetasGaleria(container) {
        if (!container) return;
        container.querySelectorAll('.gallery-card').forEach((card) => {
            const activar = () => {
                const idx = parseInt(card.getAttribute('data-job-index'), 10);
                if (!Number.isNaN(idx)) abrirLightbox(idx, card);
            };
            card.addEventListener('click', activar);
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    activar();
                }
            });
        });
    }

    // Habilitar Lightbox incluso sobre las tarjetas iniciales (antes/sin Supabase)
    const trabajosContainer = document.getElementById('trabajos-grid');
    if (trabajosContainer) {
        const staticCards = Array.from(trabajosContainer.querySelectorAll('.gallery-card'));
        trabajosCargados = staticCards.map((card) => {
            const img = card.querySelector('img');
            const label = card.querySelector('.gallery-card-label');
            return {
                titulo: label ? label.textContent.trim() : 'Trabajo realizado',
                descripcion: img ? img.alt : '',
                imagenes: [img ? img.currentSrc || img.src : utils.FALLBACK_IMAGE]
            };
        });
        vincularTarjetasGaleria(trabajosContainer);
    }

    // =========================================================================
    // 4. CARGA DINÁMICA DESDE SUPABASE (TRABAJOS Y CONFIGURACIÓN)
    // =========================================================================
    async function cargarTrabajosDesdeSupabase() {
        if (!window.supabaseClient || !trabajosContainer) return;

        try {
            const { data: trabajos, error } = await window.supabaseClient
                .from('trabajos')
                .select('*')
                .eq('activo', true)
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Error al consultar trabajos en Supabase:', error.message);
                return;
            }

            if (trabajos && trabajos.length > 0) {
                trabajosCargados = trabajos;

                const htmlTarjetas = trabajos.map((trabajo, index) => {
                    const fotos = utils.extraerFotosTrabajo(trabajo);
                    const imagenSrc = utils.escapeHtml(fotos[0]);
                    const titulo = utils.escapeHtml(trabajo.titulo || 'Trabajo realizado');
                    const totalFotos = fotos.length;

                    return `
                        <div class="gallery-card" role="button" tabindex="0" data-job-index="${index}" title="Hacé clic para ver las fotos">
                            <img
                                src="${imagenSrc}"
                                alt="${titulo}"
                                class="gallery-card-img"
                                loading="lazy"
                                decoding="async"
                                onerror="this.onerror=null;this.src='${utils.FALLBACK_IMAGE}'"
                            >
                            ${totalFotos > 1 ? `<span class="gallery-card-badge" aria-label="${totalFotos} fotos">📷 ${totalFotos} fotos</span>` : ''}
                            <div class="gallery-card-overlay">
                                <span class="gallery-card-label">${titulo}</span>
                            </div>
                        </div>
                    `;
                }).join('');

                trabajosContainer.innerHTML = htmlTarjetas;
                vincularTarjetasGaleria(trabajosContainer);
                highlightActiveLink();
            }
        } catch (err) {
            console.error('Error inesperado al cargar trabajos:', err);
        }
    }

    async function cargarConfiguracionDesdeSupabase() {
        if (!window.supabaseClient) return;

        try {
            const { data: config, error } = await window.supabaseClient
                .from('configuracion')
                .select('*')
                .eq('id', 1)
                .single();

            if (error) {
                console.error('Error al consultar configuración en Supabase:', error.message);
                return;
            }

            if (!config) return;

            const numeroWhatsApp = utils.normalizarWhatsApp(config.whatsapp_numero);
            const waConsultaUrl = `https://wa.me/${numeroWhatsApp}?text=Hola%20Montajes%20Sur,%20quisiera%20hacer%20una%20consulta`;
            const waProyectoUrl = `https://wa.me/${numeroWhatsApp}?text=Hola%20Montajes%20Sur,%20tengo%20un%20proyecto%20y%20quisiera%20asesoramiento`;

            const linksConsulta = [
                'nav-whatsapp-btn',
                'nav-whatsapp-mobile-btn',
                'floating-whatsapp-btn',
                'footer-telefono-link'
            ];
            linksConsulta.forEach((id) => {
                const el = document.getElementById(id);
                if (el) el.href = waConsultaUrl;
            });

            const ctaWhatsApp = document.getElementById('cta-whatsapp-btn');
            if (ctaWhatsApp) ctaWhatsApp.href = waProyectoUrl;

            const ctaBannerDesc = document.getElementById('cta-banner-desc');
            if (ctaBannerDesc && config.texto_banner) {
                ctaBannerDesc.textContent = config.texto_banner;
            }

            const footerTelefono = document.getElementById('footer-telefono');
            if (footerTelefono && config.telefono_contacto) {
                footerTelefono.textContent = config.telefono_contacto;
            }

            const footerEmail = document.getElementById('footer-email');
            const footerEmailLink = document.getElementById('footer-email-link');
            if (config.email_contacto) {
                const cleanEmail = config.email_contacto.trim();
                if (footerEmail) footerEmail.textContent = cleanEmail;
                if (footerEmailLink) footerEmailLink.href = `mailto:${cleanEmail}`;
            }

            const footerCobertura = document.getElementById('footer-cobertura');
            if (footerCobertura && config.cobertura_texto) {
                footerCobertura.textContent = config.cobertura_texto;
            }
        } catch (err) {
            console.error('Error inesperado al cargar configuración:', err);
        }
    }

    // Ejecutar ambas consultas en paralelo sin bloquear el hilo principal
    Promise.allSettled([
        cargarTrabajosDesdeSupabase(),
        cargarConfiguracionDesdeSupabase()
    ]);
});
