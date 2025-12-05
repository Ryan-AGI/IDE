// State
let groups = [];
let editingGroupId = null;

// DOM Elements
const app = document.getElementById('app');
const navMenu = document.getElementById('nav-menu');
const mainContent = document.getElementById('main-content');
const modal = document.getElementById('editor-modal');
const btnOpenEditor = document.getElementById('btn-open-editor');
const btnCloseEditor = document.getElementById('btn-close-editor');
const btnAddGroup = document.getElementById('btn-add-group');
const btnExport = document.getElementById('btn-export');
const inputGroupName = document.getElementById('input-group-name');
const inputLinks = document.getElementById('input-links');
const inputCols = document.getElementById('input-cols');
const groupList = document.getElementById('group-list');

// Colors Palette (Pastel-ish)
const colors = [
    '#e74c3c', '#8e44ad', '#3498db', '#1abc9c', '#2ecc71',
    '#f1c40f', '#e67e22', '#34495e', '#95a5a6', '#d35400',
    '#7f8c8d', '#2980b9', '#27ae60', '#16a085', '#f39c12'
];

function getRandomColor() {
    return colors[Math.floor(Math.random() * colors.length)];
}

// Logic

function escapeHtml(text) {
    if (!text) return text;
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function parseLinks(text) {
    const lines = text.split('\n');
    const links = [];
    const regex1 = /(.+)\s-\s(https?:\/\/\S+)/; // Title - URL
    const regex2 = /(https?:\/\/\S+)\s\|\s(.+)/; // URL | Title

    lines.forEach(line => {
        line = line.trim();
        if (!line) return;

        let match = line.match(regex1);
        if (match) {
            links.push({ title: match[1].trim(), url: match[2].trim() });
            return;
        }

        match = line.match(regex2);
        if (match) {
            links.push({ title: match[2].trim(), url: match[1].trim() });
            return;
        }

        // Fallback: if just a URL
        if (line.startsWith('http')) {
             links.push({ title: line, url: line });
        }
    });
    return links;
}

function render() {
    // 1. Render Sidebar
    navMenu.innerHTML = '';
    groups.forEach((group, index) => {
        const a = document.createElement('a');
        a.className = 'nav-item';
        a.href = '#group-' + index;
        a.textContent = group.name; // textContent handles escaping automatically
        navMenu.appendChild(a);
    });

    // 2. Render Main Content
    mainContent.innerHTML = '';

    if (groups.length === 0) {
        mainContent.innerHTML = `
            <div class="empty-state">
                <h2>Welcome!</h2>
                <p>Click "Add / Edit Groups" to start building your navigation page.</p>
            </div>`;
    }

    groups.forEach((group, index) => {
        const section = document.createElement('section');
        section.className = 'group-section';
        section.id = 'group-' + index;

        const h2 = document.createElement('h2');
        h2.className = 'group-title';
        h2.textContent = group.name;
        section.appendChild(h2);

        const grid = document.createElement('div');
        grid.className = 'grid-container';
        grid.style.gridTemplateColumns = `repeat(${group.cols || 5}, 1fr)`;

        group.links.forEach(link => {
            const card = document.createElement('a');
            card.className = 'card';
            card.href = link.url;
            card.target = "_blank";
            card.style.backgroundColor = getRandomColor();

            const span = document.createElement('span');
            span.className = 'card-title';
            span.textContent = link.title;

            card.appendChild(span);
            grid.appendChild(card);
        });

        section.appendChild(grid);
        mainContent.appendChild(section);
    });
}

function renderGroupList() {
    groupList.innerHTML = '';
    groups.forEach((group, index) => {
        const li = document.createElement('li');
        // Using escapeHtml for innerHTML insertion
        li.innerHTML = `
            <span>${escapeHtml(group.name)} (${group.links.length} links)</span>
            <div>
                <button class="btn primary" onclick="editGroup(${index})">Edit</button>
                <button class="btn danger" onclick="deleteGroup(${index})">Delete</button>
            </div>
        `;
        groupList.appendChild(li);
    });
}

// Slugify is no longer needed for IDs but kept if needed for other purposes, though we use index now.
// I'll keep it just in case or remove if unused. It is unused now, but I'll leave it out of this overwrite.

// Actions

function addOrUpdateGroup() {
    const name = inputGroupName.value.trim();
    const linksText = inputLinks.value;
    const cols = parseInt(inputCols.value) || 5;

    if (!name) {
        alert("Group Name is required");
        return;
    }

    const links = parseLinks(linksText);

    if (editingGroupId !== null) {
        // Update
        groups[editingGroupId] = { name, links, rawLinks: linksText, cols };
        editingGroupId = null;
    } else {
        // Add
        groups.push({ name, links, rawLinks: linksText, cols });
    }

    // Reset Form
    inputGroupName.value = '';
    inputLinks.value = '';
    inputCols.value = '5';

    render();
    renderGroupList();
    btnAddGroup.textContent = "Add Group";
}

window.editGroup = function(index) {
    const group = groups[index];
    inputGroupName.value = group.name;
    inputLinks.value = group.rawLinks;
    inputCols.value = group.cols;
    editingGroupId = index;
    btnAddGroup.textContent = "Update Group";
};

window.deleteGroup = function(index) {
    if(confirm('Are you sure?')) {
        groups.splice(index, 1);

        // If we deleted the group currently being edited, or a group before it, adjust state
        if (editingGroupId === index) {
            // Deleted the one being edited, so reset form
            editingGroupId = null;
            inputGroupName.value = '';
            inputLinks.value = '';
            inputCols.value = '5';
            btnAddGroup.textContent = "Add Group";
        } else if (editingGroupId !== null && editingGroupId > index) {
            // Deleted one before the current edit target, shift index down
            editingGroupId--;
        }

        render();
        renderGroupList();
    }
};

// Export Logic

function exportHTML() {
    if (groups.length === 0) {
        alert("Please add at least one group.");
        return;
    }

    // Get the CSS content (we'll fetch it from the link tag for simplicity, or just embed a constant string)
    // For this environment, since we can't easily fetch relative URLs in a blob context sometimes,
    // I will duplicate the critical CSS needed for the output.

    const outputCSS = `
    :root {
        --bg-color: #f4f4f9;
        --sidebar-width: 250px;
        --sidebar-bg: #2c3e50;
        --sidebar-text: #ecf0f1;
        --card-text: #fff;
        --gap: 20px;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: sans-serif; background-color: var(--bg-color); color: #333; display: flex; min-height: 100vh; }
    .sidebar { width: var(--sidebar-width); background-color: var(--sidebar-bg); color: var(--sidebar-text); display: flex; flex-direction: column; padding: 20px; position: fixed; height: 100vh; overflow-y: auto; }
    .brand { font-size: 1.5rem; font-weight: bold; margin-bottom: 30px; text-align: center; }
    .nav-item { display: block; padding: 10px 15px; color: var(--sidebar-text); text-decoration: none; border-radius: 4px; margin-bottom: 5px; transition: background 0.2s; }
    .nav-item:hover { background-color: rgba(255, 255, 255, 0.1); }
    main { margin-left: var(--sidebar-width); flex: 1; padding: 40px; }
    .group-section { margin-bottom: 60px; scroll-margin-top: 20px; }
    .group-title { font-size: 2rem; margin-bottom: 20px; border-bottom: 2px solid #ddd; padding-bottom: 10px; }
    .grid-container { display: grid; gap: var(--gap); }
    .card { aspect-ratio: 4 / 3; border-radius: 8px; display: flex; align-items: center; justify-content: center; text-decoration: none; color: var(--card-text); font-weight: bold; font-size: 1.2rem; text-align: center; padding: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); transition: transform 0.2s; }
    .card:hover { transform: translateY(-5px); }
    .card-title { z-index: 2; text-shadow: 0 1px 3px rgba(0,0,0,0.3); }

    @media (max-width: 768px) {
        body { flex-direction: column; }
        .sidebar { width: 100%; position: static; height: auto; }
        main { margin-left: 0; }
    }
    `;

    // Generate HTML Content
    let sidebarHTML = '';
    let mainHTML = '';

    groups.forEach((group, index) => {
        const groupId = 'group-' + index;
        sidebarHTML += `<a class="nav-item" href="#${groupId}">${escapeHtml(group.name)}</a>`;

        let gridItems = '';
        group.links.forEach(link => {
            const color = getRandomColor();
            // Escaping title and URL for safety in HTML
            gridItems += `
            <a class="card" href="${escapeHtml(link.url)}" target="_blank" style="background-color: ${color}">
                <span class="card-title">${escapeHtml(link.title)}</span>
            </a>`;
        });

        mainHTML += `
        <section class="group-section" id="${groupId}">
            <h2 class="group-title">${escapeHtml(group.name)}</h2>
            <div class="grid-container" style="grid-template-columns: repeat(${group.cols || 5}, 1fr)">
                ${gridItems}
            </div>
        </section>`;
    });

    const fullHTML = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Navigation</title>
    <style>${outputCSS}</style>
</head>
<body>
    <aside class="sidebar">
        <div class="brand">Navigation</div>
        <nav>${sidebarHTML}</nav>
    </aside>
    <main>${mainHTML}</main>
</body>
</html>`;

    const blob = new Blob([fullHTML], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'navigation.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Event Listeners
btnOpenEditor.addEventListener('click', () => {
    modal.classList.remove('hidden');
    renderGroupList();
});

btnCloseEditor.addEventListener('click', () => {
    modal.classList.add('hidden');
    // Clear edit state
    editingGroupId = null;
    inputGroupName.value = '';
    inputLinks.value = '';
    inputCols.value = '5';
    btnAddGroup.textContent = "Add Group";
});

btnAddGroup.addEventListener('click', addOrUpdateGroup);
btnExport.addEventListener('click', exportHTML);

// Initial Render
render();
