/**
 * Montajes Sur - Acceso al Panel de Administración
 * Lógica de inicio de sesión con Supabase Auth
 */

document.addEventListener('DOMContentLoaded', async () => {
    const loginForm = document.getElementById('login-form');
    const errorBox = document.getElementById('login-error');
    const errorText = document.getElementById('login-error-text');
    const loginBtn = document.getElementById('login-btn');
    const btnText = document.getElementById('login-btn-text');
    const btnSpinner = document.getElementById('login-btn-spinner');
    const togglePasswordBtn = document.getElementById('toggle-password');
    const passwordInput = document.getElementById('password');
    const emailInput = document.getElementById('email');

    const EYE_OPEN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    const EYE_CLOSED_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

    function showError(message) {
        if (!errorBox || !errorText) return;
        errorText.textContent = message;
        errorBox.hidden = false;
    }

    function hideError() {
        if (errorBox) errorBox.hidden = true;
    }

    function setLoading(isLoading) {
        if (loginBtn) loginBtn.disabled = isLoading;
        if (btnText) btnText.hidden = isLoading;
        if (btnSpinner) btnSpinner.hidden = !isLoading;
    }

    // 1. Mostrar / Ocultar contraseña
    if (togglePasswordBtn && passwordInput) {
        togglePasswordBtn.addEventListener('click', () => {
            const isPassword = passwordInput.type === 'password';
            passwordInput.type = isPassword ? 'text' : 'password';
            togglePasswordBtn.setAttribute('aria-pressed', isPassword ? 'true' : 'false');
            togglePasswordBtn.setAttribute('aria-label', isPassword ? 'Ocultar contraseña' : 'Mostrar contraseña');
            togglePasswordBtn.innerHTML = isPassword ? EYE_CLOSED_SVG : EYE_OPEN_SVG;
        });
    }

    // 2. Verificar conexión con Supabase
    if (!window.supabaseClient) {
        showError('No se pudo conectar con el servidor de Supabase. Verificá tu conexión a internet o el archivo supabase-client.js.');
        return;
    }

    // 3. Si ya hay una sesión activa en este navegador, ir directo al panel
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session) {
            window.location.href = 'admin.html';
            return;
        }
    } catch (err) {
        console.warn('Verificación de sesión:', err);
    }

    // 4. Procesar el formulario de Login
    if (!loginForm) return;

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        hideError();

        const email = emailInput ? emailInput.value.trim() : '';
        const password = passwordInput ? passwordInput.value : '';

        if (!email || !password) {
            showError('Por favor completá tanto el correo como la contraseña.');
            return;
        }

        setLoading(true);

        try {
            const { data, error } = await window.supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (error) {
                console.error('Error devuelto por Supabase Auth:', error);

                let mensaje = 'No se pudo iniciar sesión.';
                if (error.message.includes('Invalid login credentials') || error.status === 400) {
                    mensaje = 'Contraseña o correo incorrectos. Por favor verificá mayúsculas, minúsculas y que el correo coincida con el que creaste en Supabase.';
                } else if (error.message.includes('Email not confirmed')) {
                    mensaje = 'Este correo aún no fue confirmado. Marcá la casilla "Auto Confirm User" en la solapa Authentication de Supabase.';
                } else {
                    mensaje = 'Error: ' + error.message;
                }

                showError(mensaje);
                setLoading(false);
            } else if (data && data.session) {
                window.location.href = 'admin.html';
            } else {
                throw new Error('No se recibió la sesión de usuario.');
            }
        } catch (err) {
            console.error('Error inesperado durante el login:', err);
            showError('Ocurrió un error inesperado al intentar conectar: ' + err.message);
            setLoading(false);
        }
    });
});
