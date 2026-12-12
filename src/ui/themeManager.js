export function bindThemeManager(document) {
    document.getElementById('theme-select').addEventListener('change', event => {
        document.body.className = event.target.value;
    });
}
