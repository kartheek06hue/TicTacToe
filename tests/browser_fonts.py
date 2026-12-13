"""Wait for the font selected by the rendered heading in each browser."""


def local_display_font_loaded(page, family):
    return page.evaluate(r"""async expected => {
        const heading = document.querySelector('h1');
        const style = getComputedStyle(heading);
        const unquote = value => value.trim().replace(/^(["'])(.*)\1$/, '$2');
        // Resolve the changed theme before waiting. FontFace.family may retain
        // quotes, and calling fonts.ready before style resolution can finish early.
        const selected = style.fontFamily.split(',')[0];
        if (unquote(selected) !== expected) return false;
        const faces = await document.fonts.load(
            `${style.fontWeight} ${style.fontSize} ${selected}`, heading.textContent.trim()
        );
        return faces.some(face => unquote(face.family) === expected && face.status === 'loaded');
    }""", family)
