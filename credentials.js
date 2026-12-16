/* ==========================================================================
   Mohamed Adel Elwakil — Live Firebase Hydration for CV & Certifications
   ========================================================================== */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
    getFirestore,
    collection,
    query,
    orderBy,
    onSnapshot
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const firebaseConfig = {
    apiKey: 'AIzaSyBbGM2kVfpyMNYcvGETAJ489TaP7-tWB18',
    authDomain: 'my-portfolio-6364a.firebaseapp.com',
    projectId: 'my-portfolio-6364a',
    storageBucket: 'my-portfolio-6364a.firebasestorage.app',
    messagingSenderId: '406379019023',
    appId: '1:406379019023:web:90a0cac39af7e2ad22dc7a',
    measurementId: 'G-M536Y6KP0G'
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const cvContainer = document.getElementById('cv-container');
const certsGrid = document.getElementById('certs-grid');
const certsHeading = document.getElementById('certs-section-heading');

function sanitizeUrl(rawUrl, fallback = '') {
    if (!rawUrl || typeof rawUrl !== 'string') return fallback;
    const trimmed = rawUrl.trim();
    if (!trimmed) return fallback;
    if (
        trimmed.startsWith('./') ||
        trimmed.startsWith('assets/') ||
        /^[a-zA-Z0-9._-]+\.(html|png|jpg|jpeg|webp|svg)$/i.test(trimmed)
    ) {
        return trimmed;
    }
    try {
        const parsed = new URL(trimmed, window.location.origin);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.href;
        }
    } catch {
        return fallback;
    }
    return fallback;
}

function openModalPreview(src, alt) {
    if (typeof window.openCredentialModal === 'function') {
        window.openCredentialModal(src, alt);
    }
}

function buildCvCard(item) {
    const safeImg = sanitizeUrl(item.imageUrl, './assets/cv.png');
    const altText = `${item.title || 'Professional CV'} preview`;

    const article = document.createElement('article');
    article.className = 'project-card';
    article.style.width = '100%';
    article.style.maxWidth = '860px';
    article.style.cursor = 'pointer';
    article.addEventListener('click', () => openModalPreview(safeImg, altText));

    const imgWrap = document.createElement('div');
    imgWrap.className = 'project-img-placeholder';
    imgWrap.style.height = '420px';

    const badge = document.createElement('span');
    badge.className = 'category-badge';
    badge.textContent = item.badge || 'Resume / CV';
    imgWrap.appendChild(badge);

    const img = document.createElement('img');
    img.src = safeImg;
    img.alt = altText;
    img.style.width = '100%';
    img.style.height = '100%';
    img.style.objectFit = 'cover';
    img.style.objectPosition = 'top';
    imgWrap.appendChild(img);

    const info = document.createElement('div');
    info.className = 'project-info';

    const h4 = document.createElement('h4');
    h4.textContent = item.title || 'Curriculum Vitae';
    info.appendChild(h4);

    const p = document.createElement('p');
    p.textContent = item.description || '';
    info.appendChild(p);

    const cta = document.createElement('span');
    cta.className = 'project-link';
    cta.textContent = 'Click to View Full CV →';
    info.appendChild(cta);

    article.appendChild(imgWrap);
    article.appendChild(info);
    return article;
}

function buildCertCard(item) {
    const safeImg = sanitizeUrl(item.imageUrl, './assets/ce1.png');
    const altText = `${item.title || 'Certification'} certificate preview`;

    const article = document.createElement('article');
    article.className = 'project-card';

    const imgWrap = document.createElement('div');
    imgWrap.className = 'project-img-placeholder';
    imgWrap.style.height = '240px';
    imgWrap.style.cursor = 'pointer';
    imgWrap.addEventListener('click', () => openModalPreview(safeImg, altText));

    const badge = document.createElement('span');
    badge.className = 'category-badge';
    badge.textContent = item.badge || 'Certificate';
    imgWrap.appendChild(badge);

    const img = document.createElement('img');
    img.src = safeImg;
    img.alt = altText;
    imgWrap.appendChild(img);

    const info = document.createElement('div');
    info.className = 'project-info';

    const h4 = document.createElement('h4');
    h4.textContent = item.title || 'Certificate';
    info.appendChild(h4);

    const p = document.createElement('p');
    p.textContent = item.description || '';
    info.appendChild(p);

    if (Array.isArray(item.techStack) && item.techStack.length > 0) {
        const tags = document.createElement('div');
        tags.className = 'tech-tags';
        item.techStack.slice(0, 8).forEach((t) => {
            if (typeof t === 'string' && t.trim()) {
                const s = document.createElement('span');
                s.textContent = t.trim();
                tags.appendChild(s);
            }
        });
        info.appendChild(tags);
    }

    const actions = document.createElement('div');
    actions.className = 'credential-actions';

    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.className = 'secondary-btn';
    viewBtn.style.padding = '7px 14px';
    viewBtn.style.fontSize = '0.84rem';
    viewBtn.textContent = 'View Certificate';
    viewBtn.addEventListener('click', () => openModalPreview(safeImg, altText));
    actions.appendChild(viewBtn);

    const safeVerify = sanitizeUrl(item.verifyUrl, '');
    if (safeVerify) {
        const verifyLink = document.createElement('a');
        verifyLink.href = safeVerify;
        verifyLink.target = '_blank';
        verifyLink.rel = 'noopener noreferrer';
        verifyLink.className = 'verify-badge-link';
        verifyLink.textContent = 'Verify Credential ↗';
        actions.appendChild(verifyLink);
    }

    info.appendChild(actions);
    article.appendChild(imgWrap);
    article.appendChild(info);
    return article;
}

const certsQuery = query(collection(db, 'certificates'), orderBy('order', 'asc'));
onSnapshot(
    certsQuery,
    (snapshot) => {
        if (snapshot.empty) return;
        const docs = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        const cvDocs = docs.filter((d) => d.type === 'cv');
        const certDocs = docs.filter((d) => d.type !== 'cv');

        if (cvContainer && cvDocs.length > 0) {
            const frag = document.createDocumentFragment();
            cvDocs.forEach((item) => frag.appendChild(buildCvCard(item)));
            cvContainer.replaceChildren(frag);
        }

        if (certsGrid && certDocs.length > 0) {
            const frag = document.createDocumentFragment();
            certDocs.forEach((item) => frag.appendChild(buildCertCard(item)));
            certsGrid.replaceChildren(frag);
            if (certsHeading) {
                certsHeading.textContent = `Certifications (${certDocs.length})`;
            }
        }
    },
    (error) => {
        console.warn('Firestore certificates listener notice:', error.code || error.message);
    }
);
