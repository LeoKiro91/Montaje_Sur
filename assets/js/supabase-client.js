/**
 * Montajes Sur - Hornos Industriales
 * Conexión centralizada con Supabase y utilidades compartidas
 */

(() => {
    const SUPABASE_URL = 'https://qfguwahxwylkulssplwe.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_6dirpAM-Iy34Kp8GgbEjxg_QTVTrlq2';
    const WHATSAPP_OFICIAL = '5491166340462';
    const FALLBACK_IMAGE = 'IMG/hero-horno.jpg';

    if (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function') {
        window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } else {
        console.error('La librería de Supabase no se cargó correctamente desde el CDN.');
        window.supabaseClient = null;
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sanitizeUrl(rawUrl, fallback = FALLBACK_IMAGE) {
        if (!rawUrl || typeof rawUrl !== 'string') return fallback;
        const trimmed = rawUrl.trim();
        if (!trimmed) return fallback;

        // Permitir rutas relativas seguras (sin traversal ni protocolos peligrosos)
        if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
            if (trimmed.startsWith('//')) return fallback;
            return trimmed;
        }

        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'blob:') {
                return trimmed;
            }
        } catch {
            return fallback;
        }

        return fallback;
    }

    function normalizarWhatsApp(num) {
        if (!num) return WHATSAPP_OFICIAL;
        let clean = String(num).replace(/\D/g, '');
        if (clean.includes('44398714') || clean.includes('0000000') || clean.length < 8) {
            return WHATSAPP_OFICIAL;
        }
        if (clean.startsWith('0')) clean = clean.substring(1);
        if (clean.startsWith('15')) clean = clean.substring(2);
        if (clean.length === 10) {
            clean = '549' + clean;
        } else if (clean.startsWith('54') && !clean.startsWith('549') && clean.length === 12) {
            clean = '549' + clean.substring(2);
        }
        return clean || WHATSAPP_OFICIAL;
    }

    function extraerFotosTrabajo(trabajo) {
        if (!trabajo) return [FALLBACK_IMAGE];
        let fotos = [];
        if (Array.isArray(trabajo.imagenes) && trabajo.imagenes.length > 0) {
            fotos = trabajo.imagenes;
        } else if (trabajo.imagen_url) {
            fotos = [trabajo.imagen_url];
        }
        const limpias = fotos
            .map((url) => sanitizeUrl(url, ''))
            .filter(Boolean);
        return limpias.length > 0 ? limpias : [FALLBACK_IMAGE];
    }

    window.MontajesSur = {
        WHATSAPP_OFICIAL,
        FALLBACK_IMAGE,
        escapeHtml,
        sanitizeUrl,
        normalizarWhatsApp,
        extraerFotosTrabajo
    };
})();
