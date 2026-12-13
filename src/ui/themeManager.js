export function bindThemeManager(document, onChange) {
    const selector = document.getElementById('theme-select');
    selector.addEventListener('change', (event) => onChange(event.target.value));

    return {
        render(theme) {
            selector.value = theme;
            document.body.className = theme;
        }
    };
}
