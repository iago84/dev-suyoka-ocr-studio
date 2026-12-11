const APP_CONFIG = { appName: 'SUYOKA OCR Studio', version: '1.0.0' };
let selectedImage = null;

document.addEventListener('DOMContentLoaded', async () => {
    initLicenseSection();
    setupToolEvents();
});

function setupToolEvents() {
    const language = document.getElementById('ocr-language');
    const engine = document.getElementById('ocr-engine');
    if (language) language.addEventListener('change', () => {});
    if (engine) engine.addEventListener('change', () => {});
}

async function selectImage() {
    const result = await window.suyoka.dialog.openFiles();
    if (result.success && result.files && result.files.length > 0) {
        selectedImage = result.files[0];
        document.getElementById('image-input').value = selectedImage.name;
    }
}

async function extractText() {
    const imagePath = document.getElementById('image-input').value;
    const language = document.getElementById('ocr-language').value;
    const engine = document.getElementById('ocr-engine').value;
    const resultsDiv = document.getElementById('ocr-results');
    const statusBadge = document.getElementById('ocr-status');

    if (!imagePath) {
        resultsDiv.innerHTML = '<p class="error">Please select an image first.</p>';
        return;
    }

    statusBadge.textContent = 'Processing...';
    resultsDiv.innerHTML = '<p class="empty-state">Extracting text...</p>';

    try {
        const response = await window.suyoka.fs.extractText(imagePath, language, engine);
        if (response.success && response.text) {
            resultsDiv.innerHTML = '<div class="ocr-output">' + escapeHtml(response.text) + '</div>';
            statusBadge.textContent = 'Done';
        } else {
            resultsDiv.innerHTML = '<p class="error">No text detected or extraction failed.</p>';
            statusBadge.textContent = 'No text';
        }
    } catch (error) {
        resultsDiv.innerHTML = '<p class="error">Extraction failed: ' + error.message + '</p>';
        statusBadge.textContent = 'Error';
    }
}

function clearOcr() {
    selectedImage = null;
    document.getElementById('image-input').value = '';
    document.getElementById('ocr-results').innerHTML = '<p class="empty-state">Select an image and click Extract Text to start.</p>';
    document.getElementById('ocr-status').textContent = 'Ready';
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

async function initLicenseSection() {
    const licenseSection = document.getElementById('license');
    if (!licenseSection) return;
    const licenses = await LicenseManager.getLicenses();
    renderMyLicenses(licenses);
}

function renderMyLicenses(licenses) {
    const listDiv = document.getElementById('my-licenses-list');
    if (!listDiv) return;
    if (!licenses || licenses.length === 0) {
        listDiv.innerHTML = '<p class="empty-state">No hay licencias activas.</p>';
        return;
    }
    listDiv.innerHTML = licenses.map(license => {
        const expired = LicenseManager.isExpired(license);
        const statusClass = expired ? 'expired' : 'active';
        const statusText = expired ? 'Expirada' : 'Activa';
        return '<div class="license-item"><div class="license-item-info"><div class="license-item-name">' + license.appName + '</div><div class="license-item-key">' + license.key + '</div></div><span class="license-item-status ' + statusClass + '">' + statusText + '</span></div>';
    }).join('');
}

async function activateLicense() {
    const appId = 'suyoka-ocr-studio'; const appName = 'SUYOKA OCR Studio';
    const keyInput = document.getElementById('license-key-input'); const emailInput = document.getElementById('license-email-input'); const typeSelect = document.getElementById('license-type-select'); const resultDiv = document.getElementById('license-result');
    if (!keyInput || !emailInput || !typeSelect || !resultDiv) return;
    const rawKey = keyInput.value.trim(); const email = emailInput.value.trim(); const licenseType = typeSelect.value;
    if (!rawKey || rawKey.length < 15) { showLicenseResult(resultDiv, 'error', 'Ingresa un cÃ³digo de licencia vÃ¡lido.'); return; }
    if (!email || !email.includes('@')) { showLicenseResult(resultDiv, 'error', 'Ingresa un email vÃ¡lido.'); return; }
    const result = LicenseManager.activate(appId, appName, licenseType, rawKey, email);
    if (result.success) {
        showLicenseResult(resultDiv, 'success', 'Licencia activada correctamente.\n\nClave: ' + result.license.key + '\nTipo: ' + licenseType + '\nDispositivo: ' + result.license.deviceId);
        keyInput.value = '';
        renderMyLicenses(LicenseManager.getLicenses());
    } else {
        showLicenseResult(resultDiv, 'error', result.error);
    }
}

async function validateLicense() {
    const keyInput = document.getElementById('validate-key-input');
    const resultDiv = document.getElementById('validate-result');
    if (!keyInput || !resultDiv) return;
    const rawKey = keyInput.value.trim();
    if (!rawKey || rawKey.length < 15) { showLicenseResult(resultDiv, 'error', 'Ingresa un cÃ³digo de licencia vÃ¡lido.'); return; }
    const result = LicenseManager.validate(rawKey);
    if (result.valid) {
        showLicenseResult(resultDiv, 'success', 'Licencia vÃ¡lida.\n\nApp: ' + result.license.appName + '\nTipo: ' + result.license.type);
    } else {
        showLicenseResult(resultDiv, 'error', result.error);
    }
}

function showLicenseResult(element, type, message) {
    element.className = 'license-result ' + type;
    element.textContent = message;
    element.style.display = 'block';
    setTimeout(() => { element.style.display = 'none'; }, 8000);
}

function toggleTheme() {
    document.body.classList.toggle('light-theme');
}

