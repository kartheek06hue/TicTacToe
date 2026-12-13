import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';

const files = (directory) =>
    readdirSync(directory, {withFileTypes: true}).flatMap((entry) => {
        const name = `${directory}/${entry.name}`;
        return entry.isDirectory() ? files(name) : [name];
    });

const scripts = files('src').filter((file) => file.endsWith('.js'));
const fonts = files('assets').filter((file) => file.endsWith('.woff2'));
const source = ['index.html', 'style.css', ...scripts];
const pkg = JSON.parse(readFileSync('package.json'));
assert.deepEqual(pkg.dependencies ?? {}, {}, 'Runtime dependencies are prohibited by the project budget');
assert.deepEqual(pkg.optionalDependencies ?? {}, {}, 'Optional runtime dependencies are prohibited');

for (const path of [...scripts, ...files('tests'), ...files('scripts'), 'eslint.config.js']) {
    if (!path.endsWith('.js')) continue;
    const result = spawnSync(process.execPath, ['--check', path], {stdio: 'inherit'});
    assert.equal(result.status, 0, `JavaScript syntax check failed for ${path}`);
}

const html = readFileSync('index.html', 'utf8');
const css = readFileSync('style.css', 'utf8');
assert.match(html, /<script\s+type="module"\s+src="\.\/src\/main\.js"/);
assert.match(html, /<link\s+rel="stylesheet"\s+href="\.\/style\.css"/);
assert.ok(fonts.length >= 2, 'Missing a local display font');
for (const match of css.matchAll(/url\(\s*['"]?(?<url>[^)'"]+)/g)) {
    const path = match.groups.url.trim();
    assert.ok(
        path.startsWith('./') && statSync(path).isFile(),
        `Missing or nonlocal stylesheet asset: ${path}`
    );
}

const size = (paths) => paths.reduce((bytes, path) => bytes + statSync(path).size, 0);
const observed = {
    sourceBytes: size(source),
    fontBytes: size(fonts),
    defaultResourceUrls: source.length
};
const budgets = {sourceBytes: 145000, fontBytes: 24000, defaultResourceUrls: 22};
mkdirSync('reports', {recursive: true});
writeFileSync(
    'reports/site-budgets.json',
    JSON.stringify({observed, budgets, source, fonts}, null, 2) + '\n'
);
console.table({observed, budgets});
for (const [name, limit] of Object.entries(budgets)) {
    assert.ok(observed[name] <= limit, `${name} is ${observed[name]}, above the ${limit} budget`);
}
