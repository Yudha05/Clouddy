document.addEventListener('DOMContentLoaded', function() {

    // -----------------------------------------
    // Fitur Dark Mode
    // -----------------------------------------
    const themeToggle = document.getElementById('themeToggle');
    
    // Cek apakah sebelumnya pengguna sudah memilih mode gelap
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        if (themeToggle) themeToggle.checked = true; // Nyalakan toggle di settings
    }

    // Jika toggle diklik
    if (themeToggle) {
        themeToggle.addEventListener('change', function(e) {
            if (e.target.checked) {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark'); // Simpan ke storage browser
            } else {
                document.documentElement.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
            }
        });
    }
    
    // 1. Sidebar Toggle Logic for Mobile
    const menuBtn = document.getElementById('menuBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    function toggleMenu() {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
    }

    menuBtn.addEventListener('click', toggleMenu);
    overlay.addEventListener('click', toggleMenu);

    // 2. Header Hide on Scroll Down / Show on Scroll Up
    const header = document.querySelector('.header');
    let lastScrollTop = 0;
    const delta = 5; // Toleransi scroll sebelum aksi dijalankan (mencegah kedipan)

    window.addEventListener('scroll', function() {
        let currentScroll = window.pageYOffset || document.documentElement.scrollTop;

        // Pastikan scroll melebih toleransi (delta)
        if (Math.abs(lastScrollTop - currentScroll) <= delta) {
            return;
        }

        // Jika scroll ke bawah dan sudah melewati area header
        if (currentScroll > lastScrollTop && currentScroll > header.offsetHeight) {
            // Scroll Down
            header.classList.add('hide-on-scroll');
        } else {
            // Scroll Up
            if(currentScroll + window.innerHeight < document.documentElement.scrollHeight) {
                 header.classList.remove('hide-on-scroll');
            }
        }
        
        // Simpan posisi scroll saat ini
        lastScrollTop = currentScroll <= 0 ? 0 : currentScroll; // Untuk Mobile atau negative scrolling
    }, false);


    // 3. Chart.js Initialization
    const canvas = document.getElementById('tempChart');
    if(canvas) {
        const ctx = canvas.getContext('2d');
        
        let gradient = ctx.createLinearGradient(0, 0, 0, 200);
        gradient.addColorStop(0, 'rgba(165, 166, 246, 0.4)'); 
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['6 am', '9 am', '12 pm', '03 pm', '06 pm', '09 pm', '12 am', '03 am'],
                datasets: [{
                    label: 'Temperature',
                    data: [10, 14, 18, 22, 19, 14, 12, 10],
                    borderColor: '#a5a6f6',
                    borderWidth: 2,
                    pointBackgroundColor: '#a5a6f6',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    fill: true,
                    backgroundColor: gradient,
                    tension: 0.4 
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false 
                    }
                },
                scales: {
                    y: {
                        display: false,
                        min: 5,
                        max: 25
                    },
                    x: {
                        grid: {
                            display: false,
                            drawBorder: false
                        },
                        ticks: {
                            color: '#888888',
                            font: {
                                family: "'Poppins', sans-serif",
                                size: 11
                            }
                        }
                    }
                }
            }
        });
    }


    // -----------------------------------------
    // Fitur Cuaca (Open-Meteo) + Kota Favorit (PHP)
    // -----------------------------------------
    const FAV_API = 'api_favorites.php';
    const JAKARTA = { name: 'Jakarta', country: 'ID', lat: -6.2088, lon: 106.8456 };

    // Kode cuaca WMO -> teks + ikon Font Awesome
    function weatherInfo(code, isDay = 1) {
        const map = {
            0:  ['Clear Sky', isDay ? 'fa-sun' : 'fa-moon'],
            1:  ['Mostly Clear', isDay ? 'fa-cloud-sun' : 'fa-cloud-moon'],
            2:  ['Partly Cloudy', isDay ? 'fa-cloud-sun' : 'fa-cloud-moon'],
            3:  ['Overcast', 'fa-cloud'],
            45: ['Fog', 'fa-smog'], 48: ['Fog', 'fa-smog'],
            51: ['Light Drizzle', 'fa-cloud-rain'], 53: ['Drizzle', 'fa-cloud-rain'], 55: ['Heavy Drizzle', 'fa-cloud-rain'],
            61: ['Light Rain', 'fa-cloud-rain'], 63: ['Rain', 'fa-cloud-showers-heavy'], 65: ['Heavy Rain', 'fa-cloud-showers-heavy'],
            71: ['Light Snow', 'fa-snowflake'], 73: ['Snow', 'fa-snowflake'], 75: ['Heavy Snow', 'fa-snowflake'],
            80: ['Rain Showers', 'fa-cloud-sun-rain'], 81: ['Rain Showers', 'fa-cloud-showers-heavy'], 82: ['Violent Showers', 'fa-cloud-showers-heavy'],
            95: ['Thunderstorm', 'fa-cloud-bolt'], 96: ['Thunderstorm', 'fa-cloud-bolt'], 99: ['Thunderstorm', 'fa-cloud-bolt']
        };
        return map[code] || ['Unknown', 'fa-cloud'];
    }

    // Ambil cuaca saat ini + ringkasan hari ini untuk satu koordinat
    async function fetchWeather(lat, lon) {
        const url = 'https://api.open-meteo.com/v1/forecast'
            + '?latitude=' + lat + '&longitude=' + lon
            + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,visibility'
            + '&daily=temperature_2m_max,temperature_2m_min,uv_index_max'
            + '&timezone=auto&forecast_days=1';
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal mengambil data cuaca (' + res.status + ')');
        return res.json();
    }

    // Escape teks dari user/API sebelum masuk ke innerHTML
    function esc(str) {
        const d = document.createElement('div');
        d.textContent = str;
        return d.innerHTML;
    }

    // ----- Cuaca Jakarta hari ini (index.html) -----
    const jakartaCard = document.getElementById('jakartaWeather');
    if (jakartaCard) {
        loadJakarta();
        const refreshBtn = document.getElementById('jakartaRefresh');
        if (refreshBtn) refreshBtn.addEventListener('click', loadJakarta);
    }

    async function loadJakarta() {
        const box = document.getElementById('jakartaWeather');
        box.classList.add('loading');
        try {
            const data = await fetchWeather(JAKARTA.lat, JAKARTA.lon);
            const c = data.current, d = data.daily;
            const [label, icon] = weatherInfo(c.weather_code, c.is_day);

            document.getElementById('jwTemp').textContent = Math.round(c.temperature_2m) + '°';
            document.getElementById('jwDesc').textContent = label;
            document.getElementById('jwIcon').className = 'fa-solid ' + icon;
            document.getElementById('jwFeels').textContent = Math.round(c.apparent_temperature) + '°';
            document.getElementById('jwHumidity').textContent = c.relative_humidity_2m + '%';
            document.getElementById('jwWind').textContent = Math.round(c.wind_speed_10m) + ' km/h';
            document.getElementById('jwHL').textContent =
                'H: ' + Math.round(d.temperature_2m_max[0]) + '°  L: ' + Math.round(d.temperature_2m_min[0]) + '°';
            document.getElementById('jwUV').textContent = Math.round(d.uv_index_max[0]);
            document.getElementById('jwVis').textContent = (c.visibility / 1000).toFixed(1) + ' km';
            document.getElementById('jwUpdated').textContent =
                'Updated ' + new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
            document.getElementById('jwError').style.display = 'none';
        } catch (err) {
            const e = document.getElementById('jwError');
            e.textContent = 'Tidak bisa memuat cuaca Jakarta. Cek koneksi internet lalu coba lagi.';
            e.style.display = 'block';
            console.error(err);
        } finally {
            box.classList.remove('loading');
        }
    }

    // ----- API kota favorit (PHP) -----
    async function getFavorites() {
        const res = await fetch(FAV_API);
        if (!res.ok) throw new Error('Gagal memuat favorit');
        return res.json();
    }

    async function addFavorite(city) {
        const res = await fetch(FAV_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(city)
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.message || 'Gagal menyimpan');
        return body;
    }

    async function deleteFavorite(name) {
        const res = await fetch(FAV_API, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name })
        });
        if (!res.ok) throw new Error('Gagal menghapus');
        return res.json();
    }

    // ----- Favorit di Home (index.html) -----
    const homeGrid = document.getElementById('favCities');
    if (homeGrid) {
        (async function () {
            try {
                const favs = await getFavorites();
                if (!favs.length) {
                    homeGrid.innerHTML = '<p class="empty-note">Belum ada kota favorit. Tambahkan lewat halaman Locations.</p>';
                    return;
                }
                homeGrid.innerHTML = favs.map(function (f, i) {
                    return '<div class="city-card" id="fav-' + i + '">'
                        + '<div class="city-info"><h4>' + esc(f.name) + ', ' + esc(f.country) + '</h4><p>Loading...</p></div>'
                        + '<div class="city-temp"><h2>--°</h2><i class="fa-solid fa-spinner fa-spin"></i></div></div>';
                }).join('');

                favs.forEach(async function (f, i) {
                    const card = document.getElementById('fav-' + i);
                    try {
                        const w = await fetchWeather(f.lat, f.lon);
                        const [label, icon] = weatherInfo(w.current.weather_code, w.current.is_day);
                        card.querySelector('.city-info p').textContent = label;
                        card.querySelector('.city-temp h2').textContent = Math.round(w.current.temperature_2m) + '°';
                        card.querySelector('.city-temp i').className = 'fa-solid ' + icon;
                    } catch (e) {
                        card.querySelector('.city-info p').textContent = 'Data tidak tersedia';
                        card.querySelector('.city-temp i').className = 'fa-solid fa-triangle-exclamation';
                    }
                });
            } catch (err) {
                homeGrid.innerHTML = '<p class="empty-note">Daftar favorit tidak bisa dimuat. Pastikan halaman dibuka lewat server PHP (php -S localhost:8000).</p>';
                console.error(err);
            }
        })();
    }

    // ----- Halaman Locations (locations.html) -----
    const locGrid = document.getElementById('locGrid');
    if (locGrid) {
        const addBtn = document.getElementById('addLocBtn');
        const addPanel = document.getElementById('addLocPanel');
        const searchInput = document.getElementById('citySearchInput');
        const searchResults = document.getElementById('citySearchResults');
        const gradients = {
            clear: 'linear-gradient(135deg,#f59e0b,#f97316)',
            cloud: 'linear-gradient(135deg,#64748b,#334155)',
            rain:  'linear-gradient(135deg,#3b82f6,#1e3a8a)',
            snow:  'linear-gradient(135deg,#7dd3fc,#6366f1)',
            storm: 'linear-gradient(135deg,#6d28d9,#1e1b4b)',
            night: 'linear-gradient(135deg,#312e81,#0f172a)'
        };
        function bgFor(code, isDay) {
            if (code >= 95) return gradients.storm;
            if (code >= 71 && code <= 77) return gradients.snow;
            if (code >= 51) return gradients.rain;
            if (code >= 1) return gradients.cloud;
            return isDay ? gradients.clear : gradients.night;
        }

        async function renderLocations() {
            try {
                const favs = await getFavorites();
                if (!favs.length) {
                    locGrid.innerHTML = '<p class="empty-note">Belum ada lokasi tersimpan. Klik "Add Location" untuk menambah.</p>';
                    return;
                }
                locGrid.innerHTML = favs.map(function (f, i) {
                    return '<div class="loc-card" id="loc-' + i + '" style="background:' + gradients.cloud + '">'
                        + '<div class="loc-content"><div class="loc-top"><div><h4>' + esc(f.name) + ', ' + esc(f.country) + '</h4>'
                        + '<p class="loc-time">Loading...</p></div><div class="loc-temp">--°</div></div>'
                        + '<div class="loc-bottom"><p class="loc-desc"><i class="fa-solid fa-spinner fa-spin"></i> </p>'
                        + '<p class="loc-hl"></p></div></div>'
                        + '<button class="delete-loc" data-name="' + esc(f.name).replace(/"/g, '&quot;') + '" title="Hapus"><i class="fa-regular fa-trash-can"></i></button></div>';
                }).join('');

                favs.forEach(async function (f, i) {
                    const card = document.getElementById('loc-' + i);
                    try {
                        const w = await fetchWeather(f.lat, f.lon);
                        const c = w.current, d = w.daily;
                        const [label, icon] = weatherInfo(c.weather_code, c.is_day);
                        card.style.background = bgFor(c.weather_code, c.is_day);
                        card.querySelector('.loc-time').textContent =
                            new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: w.timezone });
                        card.querySelector('.loc-temp').textContent = Math.round(c.temperature_2m) + '°';
                        card.querySelector('.loc-desc').innerHTML = '<i class="fa-solid ' + icon + '"></i> ' + label;
                        card.querySelector('.loc-hl').innerHTML =
                            'H: ' + Math.round(d.temperature_2m_max[0]) + '° &nbsp; L: ' + Math.round(d.temperature_2m_min[0]) + '°';
                    } catch (e) {
                        card.querySelector('.loc-time').textContent = 'Data tidak tersedia';
                        card.querySelector('.loc-desc').textContent = '';
                    }
                });
            } catch (err) {
                locGrid.innerHTML = '<p class="empty-note">Daftar lokasi tidak bisa dimuat. Pastikan halaman dibuka lewat server PHP (php -S localhost:8000).</p>';
                console.error(err);
            }
        }

        // Hapus (event delegation)
        locGrid.addEventListener('click', async function (e) {
            const btn = e.target.closest('.delete-loc');
            if (!btn) return;
            if (!confirm('Hapus "' + btn.dataset.name + '" dari favorit?')) return;
            try {
                await deleteFavorite(btn.dataset.name);
                renderLocations();
            } catch (err) { alert(err.message); }
        });

        // Buka / tutup panel cari kota
        addBtn.addEventListener('click', function () {
            addPanel.classList.toggle('open');
            if (addPanel.classList.contains('open')) searchInput.focus();
        });

        // Cari kota lewat Open-Meteo Geocoding (debounce 400ms)
        let timer;
        searchInput.addEventListener('input', function () {
            clearTimeout(timer);
            const q = searchInput.value.trim();
            if (q.length < 2) { searchResults.innerHTML = ''; return; }
            timer = setTimeout(async function () {
                try {
                    const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=' + encodeURIComponent(q));
                    const data = await res.json();
                    const list = data.results || [];
                    if (!list.length) { searchResults.innerHTML = '<p class="empty-note">Kota tidak ditemukan.</p>'; return; }
                    searchResults.innerHTML = list.map(function (r, i) {
                        return '<button type="button" class="search-item" data-i="' + i + '"><span><strong>' + esc(r.name) + '</strong> '
                            + '<small>' + esc([r.admin1, r.country].filter(Boolean).join(', ')) + '</small></span>'
                            + '<i class="fa-solid fa-plus"></i></button>';
                    }).join('');
                    searchResults._list = list;
                } catch (err) {
                    searchResults.innerHTML = '<p class="empty-note">Gagal mencari kota.</p>';
                }
            }, 400);
        });

        // Pilih hasil -> simpan ke PHP
        searchResults.addEventListener('click', async function (e) {
            const item = e.target.closest('.search-item');
            if (!item) return;
            const r = searchResults._list[item.dataset.i];
            try {
                await addFavorite({ name: r.name, country: r.country_code || '', lat: r.latitude, lon: r.longitude });
                searchInput.value = '';
                searchResults.innerHTML = '';
                addPanel.classList.remove('open');
                renderLocations();
            } catch (err) { alert(err.message); }
        });

        renderLocations();
    }
});
