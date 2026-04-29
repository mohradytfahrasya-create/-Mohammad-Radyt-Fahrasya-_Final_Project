// ── VARIABEL GLOBAL ANALITIK ──
let chartInstance = null;
let selectedKab = null;
let panelAnalitikTerbuka = false;  // global agar bisa diakses di registerEventListeners   // kabupaten yang sedang aktif di analitik

const WARNA_BENCANA = {
    'Banjir': '#3b82f6',
    'Tanah Longsor': '#f97316',
    'Cuaca Ekstrem': '#8b5cf6',
    'Kebakaran': '#ef4444',
};

// Dipanggil saat klik polygon
function openPanelAnalitik() {
    const panel = document.getElementById('panelAnalytics');
    const arrow = document.getElementById('arrowAnalitik');
    const panelLayer = document.getElementById('panelLayer');
    const arrowLayer = document.getElementById('arrowLayer');
    if (!panel) return;
    panel.classList.remove('opacity-0', 'translate-x-5', 'pointer-events-none');
    panel.classList.add('opacity-100', 'translate-x-0');
    if (arrow) arrow.classList.add('rotate-90');
    // tutup panel Tampilan jika terbuka
    if (panelLayer) {
        panelLayer.classList.add('opacity-0', 'translate-x-5', 'pointer-events-none');
        panelLayer.classList.remove('opacity-100', 'translate-x-0');
        if (arrowLayer) arrowLayer.classList.remove('rotate-90');
    }
}

// Update highlight kabupaten yang dipilih
function highlightKabupaten(namaKab) {
    if (!map.getLayer('kabdiy-layer')) return;
    if (namaKab) {
        map.setPaintProperty('kabdiy-layer', 'fill-color', [
            'case',
            ['==', ['get', 'WADMKK'], namaKab],
            '#1d4ed8',   // warna kabupaten terpilih
            '#3b82f6'    // warna default
        ]);
        map.setPaintProperty('kabdiy-layer', 'fill-opacity', [
            'case',
            ['==', ['get', 'WADMKK'], namaKab],
            0.55,
            0.15
        ]);
    } else {
        // Reset dengan expression agar override expression sebelumnya secara bersih
        map.setPaintProperty('kabdiy-layer', 'fill-color', ['case', ['has', 'WADMKK'], '#3b82f6', '#3b82f6']);
        map.setPaintProperty('kabdiy-layer', 'fill-opacity', ['case', ['has', 'WADMKK'], 0.3, 0.3]);
    }
}

const basemapStreet = 'https://basemap.mapid.io/styles/street-2d-building/style.json?key=69a8edeffdb1d3dbc8b3022c';
const basemapDark = 'https://basemap.mapid.io/styles/dark/style.json?key=69a8edeffdb1d3dbc8b3022c';
const basemapLight = 'https://basemap.mapid.io/styles/light/style.json?key=69c91cd5f3c6708e637e1bb0';

const map = new maplibregl.Map({
    container: 'map',
    style: basemapLight,
    center: [110.4228301247921, -7.8389080232215385],
    zoom: 9
});

const url_KabDIY = 'https://geoserver.mapid.io/layers_new/get_layer?api_key=dbe8a0967e5c4cad91d03206ae7eac81&layer_id=69eaec1cd35f269374ce72a3&project_id=69eaebf21adb68b4b7552b0a';
const url_Titik = 'https://geoserver.mapid.io/layers_new/get_layer?api_key=dbe8a0967e5c4cad91d03206ae7eac81&layer_id=69eaec241adb68b4b7552cb0&project_id=69eaebf21adb68b4b7552b0a&limit=1000';
const url_Kecamatan = 'https://geoserver.mapid.io/layers_new/get_layer?api_key=dbe8a0967e5c4cad91d03206ae7eac81&layer_id=69f18e61503d08d4a7db2e1a&project_id=69eaebf21adb68b4b7552b0a'

const DEFAULT_VIEW = { center: [110.3695, -7.7956], zoom: 9 };

// POPUP — dideklarasikan di luar load agar bisa dipakai di seluruh file
const popup = new maplibregl.Popup({
    closeButton: true,
    closeOnClick: false,
    maxWidth: '280px',
});

// ── DATA CACHE (agar tidak re-fetch saat ganti basemap) ──
let _KabDIYData = null;
let _TitikKejadianData = null;
let _KecamatanData = null;

map.on('load', async () => {

    // FETCH DATA — simpan ke cache agar bisa dipakai ulang saat ganti basemap
    [_KabDIYData, _TitikKejadianData, _KecamatanData] = await Promise.all([
        fetch(url_KabDIY).then(r => r.json()),
        fetch(url_Titik).then(r => r.json()),
        fetch(url_Kecamatan).then(r => r.json()),
    ]);

    console.log(_KabDIYData);
    console.log(_TitikKejadianData);

    // SOURCE
    map.addSource('kabdiy', {
        type: 'geojson',
        data: _KabDIYData,
    });

    map.addSource('kecamatan', {
        type: 'geojson',
        data: _KecamatanData,
    });

    map.addSource('kejadian', {
        type: 'geojson',
        data: _TitikKejadianData,
    });

    map.addSource('kejadian-cluster', {
        type: 'geojson',
        data: _TitikKejadianData,
        cluster: true,
        clusterMaxZoom: 20,
        clusterRadius: 100,
    });

    // LAYER POLYGON
    map.addLayer({
        id: 'kabdiy-layer',
        source: 'kabdiy',
        type: 'fill',
        paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.3 },
    });

    // LAYER BATAS ADMINISTRASI
    map.addLayer({
        id: 'kabdiy-outline',
        source: 'kabdiy',
        type: 'line',
        paint: { 'line-color': '#3b82f6', 'line-width': 1.5 },
    });

    // LAYER TITIK KEJADIAN
    map.addLayer({
        id: 'kejadian-layer',
        source: 'kejadian',
        type: 'circle',
        layout: { visibility: 'visible' },
        paint: {
            'circle-color': [
                'match', ['get', 'Kejadian'],
                'Banjir', '#3b82f6',
                'Tanah Longsor', '#f97316',
                'Cuaca Ekstrem', '#8b5cf6',
                'Kebakaran', '#ef4444',
                '#94a3b8'
            ],
            'circle-radius': 6,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 1,
        },
    });

    // LAYER HEATMAP
    map.addLayer({
        id: 'kejadian-heatmap',
        source: 'kejadian',
        type: 'heatmap',
        layout: { visibility: 'none' },
        maxzoom: 14,
    });

    // LAYER CLUSTER — lingkaran luar (glow)
    map.addLayer({
        id: 'kejadian-cluster-outer',
        type: 'circle',
        source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: { visibility: 'none' },
        paint: {
            'circle-color': [
                'step', ['get', 'point_count'],
                'rgba(52, 211, 153, 0.25)',
                10, 'rgba(251, 191, 36, 0.25)',
                30, 'rgba(239, 68, 68, 0.25)',
            ],
            'circle-radius': [
                'step', ['get', 'point_count'],
                24, 10, 32, 30, 42
            ],
        },
    });

    // LAYER CLUSTER — inti
    map.addLayer({
        id: 'kejadian-cluster-layer',
        type: 'circle',
        source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: { visibility: 'none' },
        paint: {
            'circle-color': [
                'step', ['get', 'point_count'],
                '#10b981',
                10, '#f59e0b',
                30, '#ef4444',
            ],
            'circle-radius': [
                'step', ['get', 'point_count'],
                16, 10, 22, 30, 30
            ],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': [
                'step', ['get', 'point_count'],
                '#34d399',
                10, '#fcd34d',
                30, '#fca5a5',
            ],
        },
    });

    // LAYER CLUSTER COUNT
    map.addLayer({
        id: 'kejadian-cluster-count',
        type: 'symbol',
        source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: {
            visibility: 'none',
            'text-field': ['to-string', ['get', 'point_count']],
            'text-size': 12,
        },
        paint: {
            'text-color': '#ffffff',
            'text-halo-color': 'rgba(0,0,0,0.2)',
            'text-halo-width': 1,
        },
    });

    // LAYER UNCLUSTERED
    map.addLayer({
        id: 'unclustered-kejadian-layer',
        type: 'circle',
        source: 'kejadian-cluster',
        filter: ['!', ['has', 'point_count']],
        layout: { visibility: 'none' },
        paint: {
            'circle-color': '#ff0000',
            'circle-radius': 6,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 1,
        },
    });

    registerEventListeners(); // ← Panggil SETELAH semua layer ditambahkan

});


// TOGGLE FLYOUT PANEL TAMPILAN DAN ANALITIK
document.addEventListener('DOMContentLoaded', () => {

    // ── TOGGLE PANEL TAMPILAN ──
    const btnLayer = document.getElementById('btnLayer');
    const panelLayer = document.getElementById('panelLayer');
    const arrowLayer = document.getElementById('arrowLayer');
    let openLayer = false;

    if (btnLayer && panelLayer) {
        btnLayer.addEventListener('click', () => {
            openLayer = !openLayer;
            if (openLayer) {
                panelLayer.classList.remove('opacity-0', 'translate-x-5', 'pointer-events-none');
                panelLayer.classList.add('opacity-100', 'translate-x-0');
                if (arrowLayer) arrowLayer.classList.add('rotate-90');
                closePanelAnalitik(); // tutup analitik
            } else {
                panelLayer.classList.add('opacity-0', 'translate-x-5', 'pointer-events-none');
                panelLayer.classList.remove('opacity-100', 'translate-x-0');
                if (arrowLayer) arrowLayer.classList.remove('rotate-90');
            }
        });
    }

    // ── TOGGLE PANEL ANALITIK ──
    const btnAnalitik = document.getElementById('btnAnalitik');
    const panelAnalytics = document.getElementById('panelAnalytics');
    const arrowAnalitik = document.getElementById('arrowAnalitik');
    let openAnalitik = false;

    if (btnAnalitik && panelAnalytics) {
        btnAnalitik.addEventListener('click', () => {
            openAnalitik = !openAnalitik;
            if (openAnalitik) {
                panelAnalytics.classList.remove('opacity-0', 'translate-x-5', 'pointer-events-none');
                panelAnalytics.classList.add('opacity-100', 'translate-x-0');
                if (arrowAnalitik) arrowAnalitik.classList.add('rotate-90');
                // tutup panel Tampilan
                if (panelLayer) {
                    panelLayer.classList.add('opacity-0', 'translate-x-5', 'pointer-events-none');
                    panelLayer.classList.remove('opacity-100', 'translate-x-0');
                    if (arrowLayer) arrowLayer.classList.remove('rotate-90');
                    openLayer = false;
                }
                panelAnalitikTerbuka = true;
                // Render chart saat panel dibuka
                updateAnalytics(null);
            } else {
                closePanelAnalitik();
            }
        });
    }

    function closePanelAnalitik() {
        const p = document.getElementById('panelAnalytics');
        const a = document.getElementById('arrowAnalitik');
        if (p) { p.classList.add('opacity-0', 'translate-x-5', 'pointer-events-none'); p.classList.remove('opacity-100', 'translate-x-0'); }
        if (a) a.classList.remove('rotate-90');
        openAnalitik = false;
        panelAnalitikTerbuka = false;
        // Reset highlight & state kabupaten saat panel ditutup
        selectedKab = null;
        highlightKabupaten(null);
    }

    // ── ZOOM ──
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    if (btnZoomIn) btnZoomIn.addEventListener('click', () => map.zoomIn({ duration: 300 }));
    if (btnZoomOut) btnZoomOut.addEventListener('click', () => map.zoomOut({ duration: 300 }));

});

// FILTER — semua state filter disimpan agar bisa dikombinasikan
const activeFilters = { bulan: null, bencana: null, kabupaten: null };

function applyKejadianFilter() {
    const conditions = Object.values(activeFilters).filter(Boolean);
    if (conditions.length === 0) {
        map.setFilter('kejadian-layer', null);
    } else if (conditions.length === 1) {
        map.setFilter('kejadian-layer', conditions[0]);
    } else {
        map.setFilter('kejadian-layer', ['all', ...conditions]);
    }
}

window.filterBulan = (value) => {
    activeFilters.bulan = value === 'all' ? null : ['==', ['get', 'Bulan'], value];
    applyKejadianFilter();
};

window.filterBencana = (value) => {
    activeFilters.bencana = value === 'all' ? null : ['==', ['get', 'Kejadian'], value];
    applyKejadianFilter();
};

window.filterKabupaten = (value) => {
    if (value === 'all') {
        // Reset filter polygon kabupaten
        map.setFilter('kabdiy-layer', null);
        // Reset filter titik kejadian
        activeFilters.kabupaten = null;
        applyKejadianFilter();
        map.flyTo({ center: DEFAULT_VIEW.center, zoom: DEFAULT_VIEW.zoom, duration: 800 });
        return;
    }

    // Filter polygon kabupaten
    map.setFilter('kabdiy-layer', ['==', ['get', 'WADMKK'], value]);

    // Filter titik kejadian: cocokkan field Kabupaten di data titik
    // Coba berbagai kemungkinan nama field dan nilai (inkl. variasi penulisan)
    const variants = getNamaVariants(value);
    activeFilters.kabupaten = [
        'any',
        ...variants.map(v => ['==', ['upcase', ['get', 'Kabupaten']], v])
    ];
    applyKejadianFilter();

    // Zoom ke bounds kabupaten terpilih
    const source = map.getSource('kabdiy');
    const data = source._data;
    if (!data?.features) return;

    const feature = data.features.find(f => f.properties.WADMKK === value);
    if (!feature) return;

    let bounds = new maplibregl.LngLatBounds();
    const extendCoords = (coords) => {
        if (typeof coords[0] === 'number') bounds.extend(coords);
        else coords.forEach(extendCoords);
    };
    extendCoords(feature.geometry.coordinates);
    map.fitBounds(bounds, { padding: 40, duration: 800 });
};

// TOGGLE LAYERS
window.toggleLayerTitik = () => {
    const vis = map.getLayoutProperty('kejadian-layer', 'visibility') ?? 'visible';
    const next = vis === 'visible' ? 'none' : 'visible';
    map.setLayoutProperty('kejadian-layer', 'visibility', next);
};

window.toggleLayerAdmin = () => {
    const vis = map.getLayoutProperty('kabdiy-layer', 'visibility') ?? 'visible';
    const next = vis === 'visible' ? 'none' : 'visible';
    map.setLayoutProperty('kabdiy-layer', 'visibility', next);
};

window.toggleLayerHeatmap = () => {
    const vis = map.getLayoutProperty('kejadian-heatmap', 'visibility') ?? 'none';
    const next = vis === 'visible' ? 'none' : 'visible';
    map.setLayoutProperty('kejadian-heatmap', 'visibility', next);
};

window.toggleLayerCluster = () => {
    const vis = map.getLayoutProperty('kejadian-cluster-layer', 'visibility') ?? 'none';
    const next = vis === 'visible' ? 'none' : 'visible';

    console.log('cluster visibility:', vis, '→', next);

    map.setLayoutProperty('kejadian-cluster-outer', 'visibility', next);
    map.setLayoutProperty('kejadian-cluster-layer', 'visibility', next);
    map.setLayoutProperty('kejadian-cluster-count', 'visibility', next);
    map.setLayoutProperty('unclustered-kejadian-layer', 'visibility', next);
};

// FUNGSI: TAMBAH SOURCE (dipakai ulang saat ganti basemap)
function addAllSources() {
    const tryAdd = (fn) => { try { fn(); } catch (e) { console.warn('addSource skip:', e.message); } };

    tryAdd(() => map.addSource('kabdiy', { type: 'geojson', data: _KabDIYData }));
    tryAdd(() => map.addSource('kecamatan', { type: 'geojson', data: _KecamatanData }));
    tryAdd(() => map.addSource('kejadian', { type: 'geojson', data: _TitikKejadianData }));
    tryAdd(() => map.addSource('kejadian-cluster', {
        type: 'geojson',
        data: _TitikKejadianData,
        cluster: true,
        clusterMaxZoom: 20,
        clusterRadius: 100,
    }));
}

// FUNGSI: TAMBAH LAYER (dipakai ulang saat ganti basemap)
function addAllLayers(savedVis = {}) {
    const vis = (id, def = 'visible') => savedVis[id] ?? def;
    const tryAdd = (fn) => { try { fn(); } catch (e) { console.warn('addLayer skip:', e.message); } };

    tryAdd(() => map.addLayer({
        id: 'kabdiy-layer', source: 'kabdiy', type: 'fill',
        layout: { visibility: vis('kabdiy-layer') },
        paint: { 'fill-color': '#3b82f6', 'fill-opacity': 0.3 }
    }));
    tryAdd(() => map.addLayer({
        id: 'kabdiy-outline', source: 'kabdiy', type: 'line',
        layout: { visibility: vis('kabdiy-layer') },   // ikut kabdiy-layer
        paint: { 'line-color': '#3b82f6', 'line-width': 1.5 }
    }));
    tryAdd(() => map.addLayer({
        id: 'kejadian-layer', source: 'kejadian', type: 'circle',
        layout: { visibility: vis('kejadian-layer') },
        paint: {
            'circle-color': [
                'match', ['get', 'Kejadian'],
                'Banjir', '#3b82f6',
                'Tanah Longsor', '#f97316',
                'Cuaca Ekstrem', '#8b5cf6',
                'Kebakaran', '#ef4444',
                '#94a3b8'
            ],
            'circle-radius': 6,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 1
        }
    }));
    tryAdd(() => map.addLayer({
        id: 'kejadian-heatmap', source: 'kejadian', type: 'heatmap',
        layout: { visibility: vis('kejadian-heatmap', 'none') }, maxzoom: 14
    }));
    tryAdd(() => map.addLayer({
        id: 'kejadian-cluster-outer', type: 'circle', source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: { visibility: vis('kejadian-cluster-outer', 'none') },
        paint: {
            'circle-color': ['step', ['get', 'point_count'],
                'rgba(52,211,153,0.25)', 10, 'rgba(251,191,36,0.25)', 30, 'rgba(239,68,68,0.25)'],
            'circle-radius': ['step', ['get', 'point_count'], 24, 10, 32, 30, 42],
        }
    }));
    tryAdd(() => map.addLayer({
        id: 'kejadian-cluster-layer', type: 'circle', source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: { visibility: vis('kejadian-cluster-layer', 'none') },
        paint: {
            'circle-color': ['step', ['get', 'point_count'], '#10b981', 10, '#f59e0b', 30, '#ef4444'],
            'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 30, 30],
            'circle-stroke-width': 2.5,
            'circle-stroke-color': ['step', ['get', 'point_count'], '#34d399', 10, '#fcd34d', 30, '#fca5a5'],
        }
    }));
    tryAdd(() => map.addLayer({
        id: 'kejadian-cluster-count', type: 'symbol', source: 'kejadian-cluster',
        filter: ['has', 'point_count'],
        layout: {
            visibility: vis('kejadian-cluster-count', 'none'),
            'text-field': ['to-string', ['get', 'point_count']], 'text-size': 12
        },
        paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgba(0,0,0,0.2)', 'text-halo-width': 1 }
    }));
    tryAdd(() => map.addLayer({
        id: 'unclustered-kejadian-layer', type: 'circle', source: 'kejadian-cluster',
        filter: ['!', ['has', 'point_count']],
        layout: { visibility: vis('unclustered-kejadian-layer', 'none') },
        paint: {
            'circle-color': '#2779f5', 'circle-radius': 5,
            'circle-stroke-width': 1, 'circle-stroke-color': '#000000'
        }
    }));
}

// Fungsi ganti basemap
window.gantiBasemap = (value) => {
    let styleUrl;
    if (value === 'light') styleUrl = basemapLight;
    else if (value === 'dark') styleUrl = basemapDark;
    else if (value === 'street') styleUrl = basemapStreet;
    if (!styleUrl) return;

    // Simpan state visibility sebelum style di-reset
    const getVis = (id, def = 'visible') => {
        try { return map.getLayoutProperty(id, 'visibility') ?? def; } catch { return def; }
    };
    const savedVis = {
        'kejadian-layer': getVis('kejadian-layer'),
        'kabdiy-layer': getVis('kabdiy-layer'),
        'kejadian-heatmap': getVis('kejadian-heatmap', 'none'),
        'kejadian-cluster-outer': getVis('kejadian-cluster-outer', 'none'),
        'kejadian-cluster-layer': getVis('kejadian-cluster-layer', 'none'),
        'kejadian-cluster-count': getVis('kejadian-cluster-count', 'none'),
        'unclustered-kejadian-layer': getVis('unclustered-kejadian-layer', 'none'),
    };

    map.setStyle(styleUrl);

    // Polling sampai style benar-benar siap — lebih reliable daripada style.load di MapLibre v4
    const waitForStyle = () => {
        if (map.isStyleLoaded()) {
            addAllSources();
            addAllLayers(savedVis);
            registerEventListeners();
            if (selectedKab) highlightKabupaten(selectedKab);
        } else {
            setTimeout(waitForStyle, 100);
        }
    };
    // Tunggu sebentar dulu baru mulai polling (beri waktu setStyle untuk reset internal)
    setTimeout(waitForStyle, 200);
};

// POPUP POLYGON KABUPATEN
function registerEventListeners() {
    // POPUP TITIK KEJADIAN
    map.on('click', 'kejadian-layer', (e) => {
        const p = e.features[0].properties;
        const namaKejadian = p.Kejadian || 'Kejadian';
        const namaKab = p.Kabupaten || p.WADMKK || '-';
        const namaKec = p.Kecamatan || '-';
        const tanggalKejadian = p['Tanggal Kejadian'] || '-';
        const lat = p.Latitude != null ? parseFloat(p.Latitude).toFixed(6) : e.lngLat.lat.toFixed(6);
        const lng = p.Longitude != null ? parseFloat(p.Longitude).toFixed(6) : e.lngLat.lng.toFixed(6);

        // Warna header sesuai legenda jenis bencana
        const warnaBencana = {
            'Banjir': '#3b82f6',
            'Tanah Longsor': '#f97316',
            'Cuaca Ekstrem': '#8b5cf6',
            'Kebakaran': '#ef4444',
        };
        const headerColor = warnaBencana[namaKejadian] || '#64748b';

        popup.setLngLat(e.lngLat).setHTML(`
            <div style="font-family:'Inter',sans-serif; border-radius:12px; overflow:hidden; min-width:240px; box-shadow:0 4px 16px rgba(0,0,0,0.15);">
                <div style="background:${headerColor}; padding:10px 14px;">
                    <p style="color:white; font-weight:700; font-size:13px; margin:0;">${namaKejadian}</p>
                    <p style="color:rgba(255,255,255,0.85); font-size:11px; margin:3px 0 0;">${namaKec}, ${namaKab}</p>
                </div>
                <div style="padding:10px 14px; background:white; font-size:12px; color:#475569;">
                    <table style="width:100%; border-collapse:collapse;">
                        <tr>
                            <td style="padding:3px 0; color:#94a3b8; width:40%;">Tanggal</td>
                            <td style="padding:3px 0; font-weight:600; color:#1e293b;">${tanggalKejadian}</td>
                        </tr>
                        <tr>
                            <td style="padding:3px 0; color:#94a3b8;">Kabupaten</td>
                            <td style="padding:3px 0; font-weight:600; color:#1e293b;">${namaKab}</td>
                        </tr>
                        <tr>
                            <td style="padding:3px 0; color:#94a3b8;">Kecamatan</td>
                            <td style="padding:3px 0; font-weight:600; color:#1e293b;">${namaKec}</td>
                        </tr>
                        <tr style="border-top:1px solid #f1f5f9;">
                            <td colspan="2" style="padding:6px 0 2px; color:#94a3b8; font-size:10px; text-transform:uppercase; letter-spacing:0.05em;">Koordinat</td>
                        </tr>
                        <tr>
                            <td style="padding:2px 0; color:#94a3b8;">Latitude</td>
                            <td style="padding:2px 0; font-weight:600; color:#1e293b; font-family:monospace;">${lat}</td>
                        </tr>
                        <tr>
                            <td style="padding:2px 0; color:#94a3b8;">Longitude</td>
                            <td style="padding:2px 0; font-weight:600; color:#1e293b; font-family:monospace;">${lng}</td>
                        </tr>
                    </table>
                </div>
            </div>
        `).addTo(map);
    });

    // POPUP POLYGON KABUPATEN + UPDATE ANALITIK INTERAKTIF
    map.on('click', 'kabdiy-layer', (e) => {
        // Jika klik tepat di titik kejadian, biarkan popup titik yang muncul
        if (map.queryRenderedFeatures(e.point, { layers: ['kejadian-layer'] }).length) return;

        const p = e.features[0].properties;
        const namaKab = p.WADMKK || 'Kabupaten';

        // ── Update analitik & highlight ──
        selectedKab = namaKab;
        highlightKabupaten(namaKab);
        openPanelAnalitik();
        panelAnalitikTerbuka = true;
        updateAnalytics(namaKab);

        // Kalau panel analitik aktif, tidak tampilkan popup polygon
        if (panelAnalitikTerbuka) return;

        const banjir = parseInt(p.JML_BJR) || 0;
        const longsor = parseInt(p.JML_TL) || 0;
        const cuaca = parseInt(p.JML_CUEKS) || 0;
        const kebakaran = parseInt(p.JML_KBR) || 0;
        const total = banjir + longsor + cuaca + kebakaran;

        popup.setLngLat(e.lngLat).setHTML(`
            <div style="font-family:'Inter',sans-serif; border-radius:12px; overflow:hidden; min-width:230px;">
                <div style="background:#3b82f6; padding:10px 14px;">
                    <p style="color:white; font-weight:700; font-size:13px; margin:0;">${namaKab}</p>
                    <p style="color:rgba(255,255,255,0.75); font-size:11px; margin:2px 0 0;">Provinsi DIY</p>
                </div>
                <div style="padding:12px 14px; background:white;">
                    <p style="font-size:10px; color:#94a3b8; margin:0 0 8px; text-transform:uppercase; letter-spacing:0.05em;">Rekap Kejadian</p>
                    <table style="width:100%; border-collapse:collapse; font-size:12px; color:#475569;">
                        <tr>
                            <td style="padding:3px 0;">
                                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#3b82f6;margin-right:6px;"></span>Banjir
                            </td>
                            <td style="font-weight:600; color:#1e293b; text-align:right;">${banjir}</td>
                        </tr>
                        <tr>
                            <td style="padding:3px 0;">
                                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#f59e0b;margin-right:6px;"></span>Tanah Longsor
                            </td>
                            <td style="font-weight:600; color:#1e293b; text-align:right;">${longsor}</td>
                        </tr>
                        <tr>
                            <td style="padding:3px 0;">
                                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#8b5cf6;margin-right:6px;"></span>Cuaca Ekstrem
                            </td>
                            <td style="font-weight:600; color:#1e293b; text-align:right;">${cuaca}</td>
                        </tr>
                        <tr>
                            <td style="padding:3px 0;">
                                <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#ef4444;margin-right:6px;"></span>Kebakaran
                            </td>
                            <td style="font-weight:600; color:#1e293b; text-align:right;">${kebakaran}</td>
                        </tr>
                        <tr style="border-top:1px solid #f1f5f9;">
                            <td style="padding:5px 0 0; font-weight:600; color:#334155;">Total</td>
                            <td style="padding:5px 0 0; font-weight:700; color:#1e293b; text-align:right;">${total}</td>
                        </tr>
                    </table>
                </div>
            </div>
        `).addTo(map);
    });

    // CURSOR POINTER
    map.on('mouseenter', 'kejadian-layer', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'kejadian-layer', () => { map.getCanvas().style.cursor = ''; });
    map.on('mouseenter', 'kabdiy-layer', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'kabdiy-layer', () => { map.getCanvas().style.cursor = ''; });
};

// PAINT CONTROLS
window.setPaintKejadian = (value) => map.setPaintProperty('kejadian-layer', 'circle-color', value);
window.setPaintOpacityKejadian = (value) => map.setPaintProperty('kejadian-layer', 'circle-opacity', value);
window.setPaintAdmin = (value) => map.setPaintProperty('kabdiy-layer', 'fill-color', value);
window.setPaintOpacityAdmin = (value) => map.setPaintProperty('kabdiy-layer', 'fill-opacity', value);

// ZOOM IN DAN ZOOM OUT
document.addEventListener('DOMContentLoaded', () => {
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');

    if (btnZoomIn) {
        btnZoomIn.addEventListener('click', () => {
            map.zoomIn({ duration: 300 });
        });
    }

    if (btnZoomOut) {
        btnZoomOut.addEventListener('click', () => {
            map.zoomOut({ duration: 300 });
        });
    }
});

const NAMA_KAB_MAP = {
    'GUNUNGKIDUL': ['GUNUNGKIDUL', 'GUNUNG KIDUL'],
    'BANTUL': ['BANTUL'],
    'SLEMAN': ['SLEMAN'],
    'KULON PROGO': ['KULON PROGO', 'KULONPROGO'],
    'KOTA YOGYAKARTA': ['KOTA YOGYAKARTA', 'YOGYAKARTA'],
};

// Normalisasi: cari semua varian nama kabupaten yang mungkin
function getNamaVariants(filterKab) {
    const upper = filterKab.toUpperCase();
    for (const [key, variants] of Object.entries(NAMA_KAB_MAP)) {
        if (variants.includes(upper) || upper === key) return variants;
    }
    return [upper]; // fallback: pakai nama aslinya
}

// FUNGSI ANALITIK
function updateAnalytics(filterKab) {
    const content = document.getElementById('analyticsContent');
    const canvas = document.getElementById('chartKejadian');
    const header = document.getElementById('analyticsHeader');
    if (!content || !_KecamatanData) return;

    const kabFeatures = _KecamatanData.features || [];
    const JENIS = ['TANAH LONGSOR', 'CUACA EKSTREM', 'BANJIR', 'KEBAKARAN'];
    const WARNA_FIELD = {
        'TANAH LONGSOR': '#f97316',
        'CUACA EKSTREM': '#8b5cf6',
        'BANJIR': '#3b82f6',
        'KEBAKARAN': '#ef4444',
    };
    const toTitle = s => s.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

    // ── Update header ──
    const label = filterKab
        ? filterKab.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
        : 'Seluruh DIY';
    if (header) {
        header.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                <p style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#94a3b8;margin:0;">
                    ${filterKab ? label : 'Seluruh DIY'}
                </p>
                ${filterKab ? `<button onclick="resetAnalitik()"
                    style="font-size:10px;color:#3b82f6;font-weight:600;background:#eff6ff;border:1px solid #bfdbfe;
                    border-radius:6px;padding:2px 8px;cursor:pointer;white-space:nowrap;">
                    Semua DIY
                </button>` : ''}
            </div>
        `;
    }

    let chartLabels, chartValues, chartColors, totalKejadian, summaryRows;

    if (!filterKab) {
        // ── MODE SELURUH DIY: per kabupaten ──
        const KAB_LIST = ['BANTUL', 'SLEMAN', 'GUNUNGKIDUL', 'KULON PROGO', 'KOTA YOGYAKARTA'];
        const kabTotals = {};
        KAB_LIST.forEach(k => kabTotals[k] = 0);

        kabFeatures.forEach(f => {
            const p = f.properties;
            // Normalisasi: cocokkan ke KAB_LIST yang uppercase
            const kabRaw = (p.KABUPATEN || p.Kabupaten || '').toUpperCase()
                .replace('KOTA YOGYAKARTA', 'KOTA YOGYAKARTA')
                .replace('YOGYAKARTA', 'KOTA YOGYAKARTA'); // alias
            const matched = KAB_LIST.find(k => kabRaw.includes(k) || k.includes(kabRaw));
            if (matched) {
                JENIS.forEach(j => { kabTotals[matched] += parseInt(p[j]) || 0; });
            }
        });

        // Menghitung ringkasan per jenis bencana seluruh DIY
        const jenisTotals = {};
        JENIS.forEach(j => jenisTotals[j] = 0);
        kabFeatures.forEach(f => {
            const p = f.properties;
            JENIS.forEach(j => { jenisTotals[j] += parseInt(p[j]) || 0; });
        });
        totalKejadian = Object.values(jenisTotals).reduce((a, b) => a + b, 0);

        summaryRows = JENIS.map(j => ({
            nama: toTitle(j), jumlah: jenisTotals[j], warna: WARNA_FIELD[j]
        }));

        chartLabels = Object.keys(kabTotals).map(toTitle);
        chartValues = Object.values(kabTotals);
        chartColors = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ef4444'];

    } else {
        // ── MODE PER KABUPATEN: per kecamatan ──
        const variants = getNamaVariants(filterKab);
        const filtered = kabFeatures.filter(f => {
            const kab = (f.properties?.KABUPATEN || f.properties?.Kabupaten || '').toUpperCase();
            return variants.some(v => kab.includes(v) || v.includes(kab));
        });

        if (!filtered.length) {
            content.innerHTML = '<p style="font-size:12px;color:#94a3b8;text-align:center;padding:16px 0;">Tidak ada data kecamatan</p>';
            if (canvas) canvas.style.display = 'none';
            return;
        }

        // Hitung total per jenis bencana di kabupaten
        const jenisTotals = {};
        JENIS.forEach(j => jenisTotals[j] = 0);
        filtered.forEach(f => {
            JENIS.forEach(j => { jenisTotals[j] += parseInt(f.properties[j]) || 0; });
        });
        totalKejadian = Object.values(jenisTotals).reduce((a, b) => a + b, 0);

        summaryRows = JENIS.map(j => ({
            nama: toTitle(j), jumlah: jenisTotals[j], warna: WARNA_FIELD[j]
        }));

        // Chart: total kejadian per kecamatan
        const kecData = filtered.map(f => {
            const p = f.properties;
            const total = JENIS.reduce((s, j) => s + (parseInt(p[j]) || 0), 0);
            return { nama: toTitle(p.KECAMATAN || '?'), total };
        }).sort((a, b) => b.total - a.total);

        chartLabels = kecData.map(d => d.nama);
        chartValues = kecData.map(d => d.total);
        chartColors = kecData.map((_, i) => {
            const palette = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ef4444', '#06b6d4', '#84cc16', '#f43f5e'];
            return palette[i % palette.length];
        });
    }

    // ── Render ringkasan per jenis bencana ──
    content.innerHTML = `
        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;
            display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span style="font-size:11px;font-weight:600;color:#2563eb;">
                ${filterKab ? label : 'Seluruh DIY'}
            </span>
            <span style="font-size:13px;font-weight:700;color:#1d4ed8;">${totalKejadian} kejadian</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
            ${summaryRows.map(r => `
                <div>
                    <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
                        <span style="color:#475569;">${r.nama}</span>
                        <span style="font-weight:600;color:#1e293b;">${r.jumlah}</span>
                    </div>
                    <div style="width:100%;background:#f1f5f9;border-radius:99px;height:6px;">
                        <div style="height:6px;border-radius:99px;
                            width:${totalKejadian ? Math.round(r.jumlah / totalKejadian * 100) : 0}%;
                            background:${r.warna};"></div>
                    </div>
                </div>
            `).join('')}
        </div>
        <p style="font-size:10px;color:#94a3b8;margin:10px 0 4px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">
            ${filterKab ? 'Per Kecamatan' : 'Per Kabupaten'}
        </p>
    `;

    // ── Chart ──
    if (canvas) {
        canvas.style.display = 'block';
        if (chartInstance) chartInstance.destroy();

        chartInstance = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: chartLabels,
                datasets: [{
                    label: 'Jumlah Kejadian',
                    data: chartValues,
                    backgroundColor: chartColors.map(c => c + '33'),
                    borderColor: chartColors,
                    borderWidth: 2,
                    borderRadius: 6,
                    borderSkipped: false,
                }],
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => ` ${ctx.parsed.x} kejadian` } },
                },
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, font: { size: 10 }, color: '#94a3b8' },
                        grid: { color: '#f1f5f9' },
                    },
                    y: {
                        ticks: { font: { size: filterKab ? 10 : 11 }, color: '#475569' },
                        grid: { display: false },
                    },
                },
            },
        });
        canvas.height = chartLabels.length * 44 + 20;
    }
}

// Reset analitik ke seluruh DIY
window.resetAnalitik = () => {
    selectedKab = null;
    highlightKabupaten(null);
    updateAnalytics(null);
    // Reset filter titik kejadian jika filter kabupaten aktif dari klik polygon
    if (activeFilters.kabupaten) {
        activeFilters.kabupaten = null;
        applyKejadianFilter();
    }
};