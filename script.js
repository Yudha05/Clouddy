document.addEventListener('DOMContentLoaded', function () {
    const FAV_API = 'api_favorites.php';
    const DEFAULT_CITY = { name: 'Jakarta', country: 'ID', lat: -6.2088, lon: 106.8456 };
    const DEFAULT_SETTINGS = {
        name: 'Yudha Alif',
        email: 'yudha@example.com',
        location: 'Jakarta, Indonesia',
        avatar: '',
        unit: 'C',
        timeFormat: '12h',
        notifDaily: true,
        notifSevere: true,
        notifRain: false
    };

    // -----------------------------------------
    // Storage & Formatting Helpers
    // -----------------------------------------
    function getSettings() {
        try {
            const raw = localStorage.getItem('clouddy_settings');
            return raw ? Object.assign({}, DEFAULT_SETTINGS, JSON.parse(raw)) : Object.assign({}, DEFAULT_SETTINGS);
        } catch (e) {
            return Object.assign({}, DEFAULT_SETTINGS);
        }
    }

    function saveSettings(next) {
        localStorage.setItem('clouddy_settings', JSON.stringify(next));
    }

    function getActiveCity() {
        try {
            const raw = localStorage.getItem('clouddy_active_city');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed.lat === 'number' && typeof parsed.lon === 'number' && parsed.name) {
                    return parsed;
                }
            }
        } catch (e) { /* fallback */ }
        return Object.assign({}, DEFAULT_CITY);
    }

    function setActiveCity(city) {
        localStorage.setItem('clouddy_active_city', JSON.stringify({
            name: city.name,
            country: city.country || '',
            lat: Number(city.lat),
            lon: Number(city.lon)
        }));
    }

    function convertTemp(celsius) {
        const s = getSettings();
        if (s.unit === 'F') return Math.round((celsius * 9) / 5 + 32);
        return Math.round(celsius);
    }

    function formatTemp(celsius, withUnit = false) {
        const s = getSettings();
        const val = convertTemp(celsius);
        return withUnit ? val + '°' + s.unit : val + '°';
    }

    function formatClock(dateObj, timeZone) {
        const s = getSettings();
        const opts = {
            hour: '2-digit',
            minute: '2-digit',
            hour12: s.timeFormat === '12h'
        };
        if (timeZone) opts.timeZone = timeZone;
        try {
            return new Intl.DateTimeFormat('en-US', opts).format(dateObj);
        } catch (e) {
            return dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: s.timeFormat === '12h' });
        }
    }

    function formatIsoClock(isoStr) {
        if (!isoStr || !isoStr.includes('T')) return '--:--';
        const timePart = isoStr.split('T')[1];
        const [hhStr, mmStr] = timePart.split(':');
        const hh = parseInt(hhStr, 10);
        const mm = mmStr || '00';
        const s = getSettings();
        if (s.timeFormat === '24h') {
            return String(hh).padStart(2, '0') + ':' + mm;
        }
        const suffix = hh >= 12 ? 'PM' : 'AM';
        const h12 = hh % 12 === 0 ? 12 : hh % 12;
        return h12 + ':' + mm + ' ' + suffix;
    }

    function esc(str) {
        const d = document.createElement('div');
        d.textContent = str == null ? '' : String(str);
        return d.innerHTML;
    }

    // Toast notification
    function showToast(message, type = 'success') {
        let container = document.getElementById('toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = 'toast toast-' + type;
        const icon = type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check';
        toast.innerHTML = '<i class="fa-solid ' + icon + '"></i><span>' + esc(message) + '</span>';
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }

    // -----------------------------------------
    // Profile & Theme Sync
    // -----------------------------------------
    function getAvatarUrl(settings) {
        if (settings.avatar) return settings.avatar;
        return 'https://ui-avatars.com/api/?name=' + encodeURIComponent(settings.name || 'User') + '&background=9b99f3&color=fff';
    }

    function syncHeaderProfile() {
        const s = getSettings();
        const avatar = document.getElementById('headerAvatar');
        if (avatar) avatar.src = getAvatarUrl(s);
    }
    syncHeaderProfile();

    const themeToggle = document.getElementById('themeToggle');
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        if (themeToggle) themeToggle.checked = true;
    }

    if (themeToggle) {
        themeToggle.addEventListener('change', function (e) {
            if (e.target.checked) {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
            } else {
                document.documentElement.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
            }
        });
    }

    // -----------------------------------------
    // Sidebar Toggle (Mobile)
    // -----------------------------------------
    const menuBtn = document.getElementById('menuBtn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');

    function toggleMenu(forceClose = false) {
        if (!sidebar || !overlay) return;
        if (forceClose === true) {
            sidebar.classList.remove('active');
            overlay.classList.remove('active');
        } else {
            sidebar.classList.toggle('active');
            overlay.classList.toggle('active');
        }
    }

    if (menuBtn) menuBtn.addEventListener('click', () => toggleMenu());
    if (overlay) overlay.addEventListener('click', () => toggleMenu(true));
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            toggleMenu(true);
            closeDropdowns();
        }
    });

    // -----------------------------------------
    // Header Hide on Scroll
    // -----------------------------------------
    const header = document.querySelector('.header');
    let lastScrollTop = 0;
    const delta = 5;

    if (header) {
        window.addEventListener('scroll', function () {
            const gs = document.getElementById('globalSearchResults');
            const nd = document.getElementById('notifDropdown');
            if ((gs && gs.classList.contains('open')) || (nd && nd.classList.contains('open'))) {
                return;
            }
            const currentScroll = window.pageYOffset || document.documentElement.scrollTop;
            if (Math.abs(lastScrollTop - currentScroll) <= delta) return;

            if (currentScroll > lastScrollTop && currentScroll > header.offsetHeight) {
                header.classList.add('hide-on-scroll');
            } else if (currentScroll + window.innerHeight < document.documentElement.scrollHeight) {
                header.classList.remove('hide-on-scroll');
            }
            lastScrollTop = currentScroll <= 0 ? 0 : currentScroll;
        }, { passive: true });
    }

    // -----------------------------------------
    // Weather Helpers & API Calls (Open-Meteo)
    // -----------------------------------------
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

    const gradients = {
        clear: 'linear-gradient(135deg,#f59e0b,#f97316)',
        cloud: 'linear-gradient(135deg,#64748b,#334155)',
        rain:  'linear-gradient(135deg,#3b82f6,#1e3a8a)',
        snow:  'linear-gradient(135deg,#7dd3fc,#6366f1)',
        storm: 'linear-gradient(135deg,#6d28d9,#1e1b4b)',
        night: 'linear-gradient(135deg,#312e81,#0f172a)'
    };

    function bgFor(code, isDay = 1) {
        if (code >= 95) return gradients.storm;
        if (code >= 71 && code <= 77) return gradients.snow;
        if (code >= 51) return gradients.rain;
        if (code >= 1) return gradients.cloud;
        return isDay ? gradients.clear : gradients.night;
    }

    function getMoonPhase(date = new Date()) {
        // Approximate synodic month calculation (29.53058867 days)
        const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
        const days = (date.getTime() - knownNewMoon) / 86400000;
        const cycle = 29.53058867;
        const phase = ((days % cycle) + cycle) % cycle;
        const ratio = phase / cycle;
        if (ratio < 0.0625 || ratio >= 0.9375) return 'New Moon';
        if (ratio < 0.1875) return 'Waxing Crescent';
        if (ratio < 0.3125) return 'First Quarter';
        if (ratio < 0.4375) return 'Waxing Gibbous';
        if (ratio < 0.5625) return 'Full Moon';
        if (ratio < 0.6875) return 'Waning Gibbous';
        if (ratio < 0.8125) return 'Last Quarter';
        return 'Waning Crescent';
    }

    function aqiLabel(aqi) {
        if (aqi == null || isNaN(aqi)) return { text: 'N/A', color: 'var(--text-muted)' };
        if (aqi <= 50) return { text: aqi + ' - Good', color: '#22c55e' };
        if (aqi <= 100) return { text: aqi + ' - Moderate', color: '#eab308' };
        if (aqi <= 150) return { text: aqi + ' - Sensitive', color: '#f97316' };
        return { text: aqi + ' - Unhealthy', color: '#ef4444' };
    }

    function uvLabel(uv) {
        if (uv == null || isNaN(uv)) return '--';
        const val = Math.round(uv);
        if (val <= 2) return val + ' - Low';
        if (val <= 5) return val + ' - Moderate';
        if (val <= 7) return val + ' - High';
        if (val <= 10) return val + ' - Very High';
        return val + ' - Extreme';
    }

    async function fetchWeatherFull(lat, lon, forecastDays = 7) {
        const url = 'https://api.open-meteo.com/v1/forecast'
            + '?latitude=' + encodeURIComponent(lat)
            + '&longitude=' + encodeURIComponent(lon)
            + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,visibility,precipitation_probability'
            + '&hourly=temperature_2m,weather_code,is_day,precipitation_probability'
            + '&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,sunrise,sunset,precipitation_probability_max'
            + '&timezone=auto&forecast_days=' + forecastDays;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal mengambil data cuaca (' + res.status + ')');
        return res.json();
    }

    async function fetchWeatherSummary(lat, lon) {
        const url = 'https://api.open-meteo.com/v1/forecast'
            + '?latitude=' + encodeURIComponent(lat)
            + '&longitude=' + encodeURIComponent(lon)
            + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,visibility'
            + '&daily=temperature_2m_max,temperature_2m_min,uv_index_max'
            + '&timezone=auto&forecast_days=1';
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal mengambil data cuaca (' + res.status + ')');
        return res.json();
    }

    async function fetchAirQuality(lat, lon) {
        const url = 'https://air-quality-api.open-meteo.com/v1/air-quality'
            + '?latitude=' + encodeURIComponent(lat)
            + '&longitude=' + encodeURIComponent(lon)
            + '&current=us_aqi';
        const res = await fetch(url);
        if (!res.ok) throw new Error('AQI error');
        return res.json();
    }

    async function searchGeocoding(query) {
        const url = 'https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=' + encodeURIComponent(query);
        const res = await fetch(url);
        if (!res.ok) throw new Error('Gagal mencari kota');
        const data = await res.json();
        return data.results || [];
    }

    // -----------------------------------------
    // PHP Favorites API
    // -----------------------------------------
    async function getFavorites() {
        const res = await fetch(FAV_API, { cache: 'no-store' });
        if (!res.ok) throw new Error('Gagal memuat favorit');
        return res.json();
    }

    async function addFavorite(city) {
        const res = await fetch(FAV_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(city)
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Gagal menyimpan');
        return body;
    }

    async function deleteFavorite(name, country = '') {
        const res = await fetch(FAV_API, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name, country: country })
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.message || 'Gagal menghapus');
        return body;
    }

    // -----------------------------------------
    // Notification Bell & Global Header Search
    // -----------------------------------------
    const notifBtn = document.getElementById('notifBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    const globalSearchInput = document.getElementById('globalSearchInput');
    const globalSearchResults = document.getElementById('globalSearchResults');

    function closeDropdowns() {
        if (notifDropdown) notifDropdown.classList.remove('open');
        if (globalSearchResults) globalSearchResults.classList.remove('open');
    }

    document.addEventListener('click', function (e) {
        if (notifDropdown && notifBtn && !notifBtn.contains(e.target) && !notifDropdown.contains(e.target)) {
            notifDropdown.classList.remove('open');
        }
        if (globalSearchResults && globalSearchInput && !globalSearchInput.contains(e.target) && !globalSearchResults.contains(e.target)) {
            globalSearchResults.classList.remove('open');
        }
    });

    async function populateNotifications() {
        if (!notifDropdown) return;
        const city = getActiveCity();
        const items = [];
        try {
            const w = await fetchWeatherFull(city.lat, city.lon, 2);
            const c = w.current;
            const [label, icon] = weatherInfo(c.weather_code, c.is_day);
            items.push({
                icon: icon,
                title: city.name + ': ' + label + ' (' + formatTemp(c.temperature_2m, true) + ')',
                sub: 'Feels like ' + formatTemp(c.apparent_temperature) + ' • Humidity ' + c.relative_humidity_2m + '%'
            });
            const rainProb = w.daily?.precipitation_probability_max?.[0] ?? 0;
            if (rainProb >= 50) {
                items.push({
                    icon: 'fa-umbrella',
                    title: 'Rain Alert (' + rainProb + '% chance)',
                    sub: 'Bring an umbrella in ' + city.name + ' today.'
                });
            }
            const uvMax = w.daily?.uv_index_max?.[0] ?? 0;
            if (uvMax >= 6) {
                items.push({
                    icon: 'fa-sun',
                    title: 'High UV Index (' + Math.round(uvMax) + ')',
                    sub: 'Use sun protection during midday.'
                });
            }
        } catch (e) {
            items.push({
                icon: 'fa-cloud',
                title: 'Weather Alerts Ready',
                sub: 'Enable alerts in Settings to customize notifications.'
            });
        }

        const dot = document.getElementById('notifDot');
        if (dot) dot.style.display = items.length ? 'block' : 'none';

        notifDropdown.innerHTML = '<div class="dropdown-header"><span>Notifications</span><a href="settings.html">Settings</a></div>'
            + items.map(it =>
                '<div class="notif-item"><i class="fa-solid ' + esc(it.icon) + '"></i>'
                + '<div><strong>' + esc(it.title) + '</strong><p>' + esc(it.sub) + '</p></div></div>'
            ).join('');
    }

    if (notifBtn && notifDropdown) {
        populateNotifications();
        notifBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (globalSearchResults) globalSearchResults.classList.remove('open');
            notifDropdown.classList.toggle('open');
        });
    }

    if (globalSearchInput && globalSearchResults) {
        let searchTimer;
        globalSearchInput.addEventListener('input', function () {
            clearTimeout(searchTimer);
            const q = globalSearchInput.value.trim();
            if (q.length < 2) {
                globalSearchResults.innerHTML = '';
                globalSearchResults.classList.remove('open');
                return;
            }
            searchTimer = setTimeout(async function () {
                try {
                    const list = await searchGeocoding(q);
                    if (!list.length) {
                        globalSearchResults.innerHTML = '<p class="empty-note" style="padding:10px 14px;">Kota tidak ditemukan.</p>';
                        globalSearchResults.classList.add('open');
                        return;
                    }
                    globalSearchResults._list = list;
                    globalSearchResults.innerHTML = list.map((r, i) =>
                        '<div class="header-search-item" data-i="' + i + '">'
                        + '<button type="button" class="hs-select" data-i="' + i + '">'
                        + '<strong>' + esc(r.name) + '</strong>'
                        + '<small>' + esc([r.admin1, r.country].filter(Boolean).join(', ')) + '</small>'
                        + '</button>'
                        + '<button type="button" class="hs-fav" data-i="' + i + '" title="Save to Favorites"><i class="fa-regular fa-star"></i></button>'
                        + '</div>'
                    ).join('');
                    globalSearchResults.classList.add('open');
                } catch (err) {
                    globalSearchResults.innerHTML = '<p class="empty-note" style="padding:10px 14px;">Gagal mencari kota.</p>';
                    globalSearchResults.classList.add('open');
                }
            }, 350);
        });

        globalSearchResults.addEventListener('click', async function (e) {
            const favBtn = e.target.closest('.hs-fav');
            if (favBtn) {
                const r = globalSearchResults._list[favBtn.dataset.i];
                try {
                    await addFavorite({ name: r.name, country: r.country_code || '', lat: r.latitude, lon: r.longitude });
                    showToast(r.name + ' ditambahkan ke favorit!');
                    favBtn.innerHTML = '<i class="fa-solid fa-star"></i>';
                    if (typeof window.__reloadClouddyPage === 'function') window.__reloadClouddyPage();
                } catch (err) {
                    showToast(err.message, 'error');
                }
                return;
            }

            const selBtn = e.target.closest('.hs-select');
            if (selBtn) {
                const r = globalSearchResults._list[selBtn.dataset.i];
                setActiveCity({ name: r.name, country: r.country_code || '', lat: r.latitude, lon: r.longitude });
                globalSearchInput.value = '';
                globalSearchResults.classList.remove('open');

                if (document.getElementById('locGrid')) {
                    window.location.href = 'forecast.html';
                    return;
                }
                if (typeof window.__reloadClouddyPage === 'function') {
                    window.__reloadClouddyPage();
                }
                populateNotifications();
                showToast('Menampilkan cuaca ' + r.name);
            }
        });
    }

    // -----------------------------------------
    // Shared City Pills Builder (Forecast & Analytics)
    // -----------------------------------------
    async function renderCityPills(containerId, onSelect) {
        const container = document.getElementById(containerId);
        if (!container) return;
        const active = getActiveCity();
        let cities = [DEFAULT_CITY];
        try {
            const favs = await getFavorites();
            cities = [DEFAULT_CITY, ...favs];
        } catch (e) { /* keep default */ }

        // Deduplicate by name + country
        const seen = new Set();
        const unique = [];
        const addUnique = (c) => {
            const key = (c.name || '').toLowerCase() + '|' + (c.country || '').toLowerCase();
            if (!seen.has(key)) {
                seen.add(key);
                unique.push(c);
            }
        };
        addUnique(active);
        cities.forEach(addUnique);

        container.innerHTML = unique.slice(0, 8).map((c, idx) => {
            const isActive = c.name.toLowerCase() === active.name.toLowerCase() && (c.country || '').toLowerCase() === (active.country || '').toLowerCase();
            return '<button type="button" class="city-pill' + (isActive ? ' active' : '') + '" data-idx="' + idx + '">'
                + esc(c.name) + (c.country ? ', ' + esc(c.country) : '')
                + '</button>';
        }).join('');
        container._cities = unique;

        container.onclick = function (e) {
            const btn = e.target.closest('.city-pill');
            if (!btn) return;
            const picked = container._cities[btn.dataset.idx];
            if (!picked) return;
            setActiveCity(picked);
            renderCityPills(containerId, onSelect);
            onSelect(picked);
        };
    }

    // -----------------------------------------
    // PAGE 1: HOME (index.html)
    // -----------------------------------------
    const jakartaCard = document.getElementById('jakartaWeather');
    if (jakartaCard) {
        function updateGreeting(currentWeather) {
            const s = getSettings();
            const firstName = (s.name || 'Yudha').trim().split(/\s+/)[0];
            const hour = new Date().getHours();
            let part = 'Good Evening';
            if (hour < 12) part = 'Good Morning';
            else if (hour < 18) part = 'Good Afternoon';

            const titleEl = document.getElementById('greetingTitle');
            const subEl = document.getElementById('greetingSubtitle');
            const iconEl = document.getElementById('bannerIcon');
            if (titleEl) titleEl.textContent = part + ', ' + firstName + '!';
            if (currentWeather && subEl && iconEl) {
                const [label, icon] = weatherInfo(currentWeather.weather_code, currentWeather.is_day);
                const active = getActiveCity();
                subEl.textContent = active.name + ' is currently ' + label.toLowerCase() + ' at ' + formatTemp(currentWeather.temperature_2m, true) + '.';
                iconEl.className = 'fa-solid ' + icon;
            }
        }
        updateGreeting();

        async function loadFeaturedWeather() {
            const city = getActiveCity();
            const box = document.getElementById('jakartaWeather');
            const titleEl = document.getElementById('featuredCityTitle');
            if (titleEl) titleEl.textContent = city.name + ' Today';
            box.classList.add('loading');

            try {
                const [data, aqData] = await Promise.all([
                    fetchWeatherSummary(city.lat, city.lon),
                    fetchAirQuality(city.lat, city.lon).catch(() => null)
                ]);
                const c = data.current, d = data.daily;
                const [label, icon] = weatherInfo(c.weather_code, c.is_day);

                document.getElementById('jwTemp').textContent = formatTemp(c.temperature_2m, true);
                document.getElementById('jwDesc').textContent = label;
                document.getElementById('jwIcon').className = 'fa-solid ' + icon;
                document.getElementById('jwFeels').textContent = formatTemp(c.apparent_temperature);
                document.getElementById('jwHumidity').textContent = c.relative_humidity_2m + '%';
                document.getElementById('jwWind').textContent = Math.round(c.wind_speed_10m) + ' km/h';
                document.getElementById('jwHL').textContent =
                    'H: ' + formatTemp(d.temperature_2m_max[0]) + '  L: ' + formatTemp(d.temperature_2m_min[0]);
                document.getElementById('jwUV').textContent = Math.round(d.uv_index_max[0]);
                document.getElementById('jwVis').textContent = (c.visibility / 1000).toFixed(1) + ' km';
                document.getElementById('jwUpdated').textContent =
                    'Updated ' + formatClock(new Date()) + ' (' + (data.timezone || 'Local') + ')';
                document.getElementById('jwError').style.display = 'none';

                // Quick Overview Widgets
                const aqiEl = document.getElementById('aqiValue');
                if (aqiEl) {
                    const aqi = aqData?.current?.us_aqi;
                    const info = aqiLabel(aqi);
                    aqiEl.textContent = info.text;
                    aqiEl.style.color = info.color;
                }
                const uvEl = document.getElementById('uvValue');
                if (uvEl) uvEl.textContent = uvLabel(d.uv_index_max[0]);
                const visEl = document.getElementById('visValue');
                if (visEl) visEl.textContent = (c.visibility / 1000).toFixed(1) + ' km';
                const moonEl = document.getElementById('moonValue');
                if (moonEl) moonEl.innerHTML = '<i class="fa-solid fa-moon"></i> ' + getMoonPhase();

                updateGreeting(c);
            } catch (err) {
                const e = document.getElementById('jwError');
                e.textContent = 'Tidak bisa memuat cuaca ' + city.name + '. Cek koneksi internet lalu coba lagi.';
                e.style.display = 'block';
                console.error(err);
            } finally {
                box.classList.remove('loading');
            }
        }

        async function loadHomeFavorites() {
            const homeGrid = document.getElementById('favCities');
            if (!homeGrid) return;
            try {
                const favs = await getFavorites();
                if (!favs.length) {
                    homeGrid.innerHTML = '<p class="empty-note">Belum ada kota favorit. Tambahkan lewat halaman Locations.</p>';
                    return;
                }
                homeGrid.innerHTML = favs.map(function (f, i) {
                    return '<div class="city-card" id="fav-' + i + '" data-idx="' + i + '" title="Click to view ' + esc(f.name) + '">'
                        + '<div class="city-info"><h4>' + esc(f.name) + (f.country ? ', ' + esc(f.country) : '') + '</h4><p>Loading...</p></div>'
                        + '<div class="city-temp"><h2>--°</h2><i class="fa-solid fa-spinner fa-spin"></i></div></div>';
                }).join('');
                homeGrid._favs = favs;

                favs.forEach(async function (f, i) {
                    const card = document.getElementById('fav-' + i);
                    try {
                        const w = await fetchWeatherSummary(f.lat, f.lon);
                        const [label, icon] = weatherInfo(w.current.weather_code, w.current.is_day);
                        card.querySelector('.city-info p').textContent = label;
                        card.querySelector('.city-temp h2').textContent = formatTemp(w.current.temperature_2m);
                        card.querySelector('.city-temp i').className = 'fa-solid ' + icon;
                    } catch (e) {
                        card.querySelector('.city-info p').textContent = 'Data tidak tersedia';
                        card.querySelector('.city-temp i').className = 'fa-solid fa-triangle-exclamation';
                    }
                });

                homeGrid.onclick = function (e) {
                    const card = e.target.closest('.city-card');
                    if (!card) return;
                    const chosen = homeGrid._favs[card.dataset.idx];
                    if (!chosen) return;
                    setActiveCity(chosen);
                    loadFeaturedWeather();
                    populateNotifications();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                };
            } catch (err) {
                homeGrid.innerHTML = '<p class="empty-note">Daftar favorit tidak bisa dimuat. Pastikan halaman dibuka lewat server PHP.</p>';
                console.error(err);
            }
        }

        const refreshBtn = document.getElementById('jakartaRefresh');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', function (e) {
                e.preventDefault();
                loadFeaturedWeather();
            });
        }

        window.__reloadClouddyPage = function () {
            loadFeaturedWeather();
            loadHomeFavorites();
        };
        loadFeaturedWeather();
        loadHomeFavorites();
    }

    // -----------------------------------------
    // PAGE 2: FORECAST (forecast.html)
    // -----------------------------------------
    const hourlyBox = document.getElementById('hourlyForecast');
    const dailyBox = document.getElementById('dailyForecast');
    if (hourlyBox && dailyBox) {
        async function loadForecastPage(cityOverride) {
            const city = cityOverride || getActiveCity();
            const titleEl = document.getElementById('forecastCityTitle');
            const updatedEl = document.getElementById('forecastUpdated');
            if (titleEl) titleEl.textContent = city.name + (city.country ? ', ' + city.country : '');
            if (updatedEl) updatedEl.textContent = 'Loading...';

            try {
                const data = await fetchWeatherFull(city.lat, city.lon, 7);
                const h = data.hourly;
                const d = data.daily;

                // Determine current hour index in API local time
                const currentTimeIso = data.current?.time || '';
                const currentHourPrefix = currentTimeIso.slice(0, 13);
                let startIdx = h.time.findIndex(t => t.startsWith(currentHourPrefix));
                if (startIdx < 0) startIdx = 0;

                const sliceEnd = Math.min(startIdx + 24, h.time.length);
                let hourlyHtml = '';
                for (let i = startIdx; i < sliceEnd; i++) {
                    const isFirst = i === startIdx;
                    const label = isFirst ? 'Now' : formatIsoClock(h.time[i]);
                    const [, icon] = weatherInfo(h.weather_code[i], h.is_day[i]);
                    const pop = h.precipitation_probability?.[i] ?? 0;
                    hourlyHtml += '<div class="hourly-card' + (isFirst ? ' active' : '') + '">'
                        + '<p class="h-time">' + esc(label) + '</p>'
                        + '<i class="fa-solid ' + icon + '"></i>'
                        + '<p class="h-temp">' + formatTemp(h.temperature_2m[i]) + '</p>'
                        + '<span class="h-pop"><i class="fa-solid fa-droplet"></i> ' + pop + '%</span>'
                        + '</div>';
                }
                hourlyBox.innerHTML = hourlyHtml;

                hourlyBox.onclick = function (e) {
                    const card = e.target.closest('.hourly-card');
                    if (!card) return;
                    hourlyBox.querySelectorAll('.hourly-card').forEach(c => c.classList.remove('active'));
                    card.classList.add('active');
                };

                // 7-Day Forecast
                let dailyHtml = '';
                for (let i = 0; i < d.time.length; i++) {
                    const dateObj = new Date(d.time[i] + 'T12:00:00');
                    const dayName = i === 0 ? 'Today' : dateObj.toLocaleDateString('en-US', { weekday: 'long' });
                    const [label, icon] = weatherInfo(d.weather_code[i], 1);
                    const popMax = d.precipitation_probability_max?.[i] ?? 0;
                    dailyHtml += '<div class="daily-item">'
                        + '<div class="d-day">' + esc(dayName) + '</div>'
                        + '<div class="d-desc"><i class="fa-solid ' + icon + '"></i> <span>' + esc(label) + '</span>'
                        + '<span class="d-pop"><i class="fa-solid fa-droplet"></i> ' + popMax + '%</span></div>'
                        + '<div class="d-temp"><i class="fa-solid fa-arrow-up"></i> ' + formatTemp(d.temperature_2m_max[i])
                        + ' &nbsp; <i class="fa-solid fa-arrow-down" style="color: var(--text-muted);"></i> ' + formatTemp(d.temperature_2m_min[i]) + '</div>'
                        + '</div>';
                }
                dailyBox.innerHTML = dailyHtml;
                if (updatedEl) updatedEl.textContent = 'Updated ' + formatClock(new Date());
            } catch (err) {
                hourlyBox.innerHTML = '<p class="empty-note">Gagal memuat prakiraan per jam.</p>';
                dailyBox.innerHTML = '<p class="empty-note">Gagal memuat prakiraan 7 hari.</p>';
                if (updatedEl) updatedEl.textContent = 'Offline / Error';
                console.error(err);
            }
        }

        window.__reloadClouddyPage = function () {
            renderCityPills('forecastCityPills', loadForecastPage);
            loadForecastPage();
        };
        renderCityPills('forecastCityPills', loadForecastPage);
        loadForecastPage();
    }

    // -----------------------------------------
    // PAGE 3: LOCATIONS (locations.html)
    // -----------------------------------------
    const locGrid = document.getElementById('locGrid');
    if (locGrid) {
        const addBtn = document.getElementById('addLocBtn');
        const addPanel = document.getElementById('addLocPanel');
        const searchInput = document.getElementById('citySearchInput');
        const searchResults = document.getElementById('citySearchResults');

        if (new URLSearchParams(window.location.search).get('add') === '1') {
            addPanel.classList.add('open');
            setTimeout(() => searchInput.focus(), 100);
        }

        async function renderLocations() {
            try {
                const favs = await getFavorites();
                if (!favs.length) {
                    locGrid.innerHTML = '<p class="empty-note">Belum ada lokasi tersimpan. Klik "Add Location" untuk menambah.</p>';
                    return;
                }
                const active = getActiveCity();
                locGrid.innerHTML = favs.map(function (f, i) {
                    const isCurrent = f.name.toLowerCase() === active.name.toLowerCase() && (f.country || '').toLowerCase() === (active.country || '').toLowerCase();
                    return '<div class="loc-card' + (isCurrent ? ' current-loc' : '') + '" id="loc-' + i + '" data-idx="' + i + '" style="background:' + gradients.cloud + '">'
                        + '<div class="loc-content"><div class="loc-top"><div><h4>' + esc(f.name) + (f.country ? ', ' + esc(f.country) : '') + '</h4>'
                        + '<p class="loc-time">Loading...</p></div><div class="loc-temp">--°</div></div>'
                        + '<div class="loc-bottom"><p class="loc-desc"><i class="fa-solid fa-spinner fa-spin"></i> </p>'
                        + '<p class="loc-hl"></p></div></div>'
                        + '<button type="button" class="delete-loc" data-name="' + esc(f.name) + '" data-country="' + esc(f.country || '') + '" title="Hapus" aria-label="Hapus ' + esc(f.name) + '"><i class="fa-regular fa-trash-can"></i></button></div>';
                }).join('');
                locGrid._favs = favs;

                favs.forEach(async function (f, i) {
                    const card = document.getElementById('loc-' + i);
                    try {
                        const w = await fetchWeatherSummary(f.lat, f.lon);
                        const c = w.current, d = w.daily;
                        const [label, icon] = weatherInfo(c.weather_code, c.is_day);
                        card.style.background = bgFor(c.weather_code, c.is_day);
                        card.querySelector('.loc-time').textContent = formatClock(new Date(), w.timezone);
                        card.querySelector('.loc-temp').textContent = formatTemp(c.temperature_2m);
                        card.querySelector('.loc-desc').innerHTML = '<i class="fa-solid ' + icon + '"></i> ' + esc(label);
                        card.querySelector('.loc-hl').innerHTML =
                            'H: ' + formatTemp(d.temperature_2m_max[0]) + ' &nbsp; L: ' + formatTemp(d.temperature_2m_min[0]);
                    } catch (e) {
                        card.querySelector('.loc-time').textContent = 'Data tidak tersedia';
                        card.querySelector('.loc-desc').textContent = '';
                    }
                });
            } catch (err) {
                locGrid.innerHTML = '<p class="empty-note">Daftar lokasi tidak bisa dimuat. Pastikan halaman dibuka lewat server PHP.</p>';
                console.error(err);
            }
        }

        locGrid.addEventListener('click', async function (e) {
            const btn = e.target.closest('.delete-loc');
            if (btn) {
                e.stopPropagation();
                if (!confirm('Hapus "' + btn.dataset.name + '" dari favorit?')) return;
                try {
                    await deleteFavorite(btn.dataset.name, btn.dataset.country || '');
                    showToast(btn.dataset.name + ' dihapus dari favorit');
                    renderLocations();
                } catch (err) {
                    showToast(err.message, 'error');
                }
                return;
            }

            const card = e.target.closest('.loc-card');
            if (card && locGrid._favs) {
                const picked = locGrid._favs[card.dataset.idx];
                if (picked) {
                    setActiveCity(picked);
                    window.location.href = 'forecast.html';
                }
            }
        });

        addBtn.addEventListener('click', function () {
            addPanel.classList.toggle('open');
            if (addPanel.classList.contains('open')) searchInput.focus();
        });

        let timer;
        searchInput.addEventListener('input', function () {
            clearTimeout(timer);
            const q = searchInput.value.trim();
            if (q.length < 2) { searchResults.innerHTML = ''; return; }
            timer = setTimeout(async function () {
                try {
                    const list = await searchGeocoding(q);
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

        searchResults.addEventListener('click', async function (e) {
            const item = e.target.closest('.search-item');
            if (!item) return;
            const r = searchResults._list[item.dataset.i];
            try {
                await addFavorite({ name: r.name, country: r.country_code || '', lat: r.latitude, lon: r.longitude });
                searchInput.value = '';
                searchResults.innerHTML = '';
                addPanel.classList.remove('open');
                showToast(r.name + ' berhasil ditambahkan!');
                renderLocations();
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        window.__reloadClouddyPage = renderLocations;
        renderLocations();
    }

    // -----------------------------------------
    // PAGE 4: ANALYTICS (analytics.html)
    // -----------------------------------------
    const analyticsPage = document.getElementById('analyticsPage');
    if (analyticsPage) {
        let tempChartInstance = null;
        let currentTab = 'today';
        let cachedAnalyticsData = null;

        function renderAnalyticsChart(data, tab) {
            const canvas = document.getElementById('tempChart');
            if (!canvas || !data || typeof Chart === 'undefined') return;
            const ctx = canvas.getContext('2d');
            if (tempChartInstance) {
                tempChartInstance.destroy();
                tempChartInstance = null;
            }

            let labels = [];
            let values = [];
            let valuesMin = null;

            if (tab === 'week') {
                labels = data.daily.time.map((t, i) => i === 0 ? 'Today' : new Date(t + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }));
                values = data.daily.temperature_2m_max.map(v => convertTemp(v));
                valuesMin = data.daily.temperature_2m_min.map(v => convertTemp(v));
            } else {
                const curPrefix = (data.current?.time || '').slice(0, 13);
                let startIdx = data.hourly.time.findIndex(t => t.startsWith(curPrefix));
                if (startIdx < 0) startIdx = 0;
                for (let step = 0; step < 8; step++) {
                    const idx = startIdx + step * 3;
                    if (idx < data.hourly.time.length) {
                        labels.push(step === 0 ? 'Now' : formatIsoClock(data.hourly.time[idx]));
                        values.push(convertTemp(data.hourly.temperature_2m[idx]));
                    }
                }
            }

            const allNums = valuesMin ? values.concat(valuesMin) : values;
            const minVal = Math.min(...allNums) - 3;
            const maxVal = Math.max(...allNums) + 3;
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            const tickColor = isDark ? '#a0a0b5' : '#888888';

            const gradient = ctx.createLinearGradient(0, 0, 0, 200);
            gradient.addColorStop(0, 'rgba(155, 153, 243, 0.45)');
            gradient.addColorStop(1, 'rgba(155, 153, 243, 0)');

            const datasets = [{
                label: tab === 'week' ? 'High' : 'Temperature',
                data: values,
                borderColor: '#9b99f3',
                borderWidth: 2.5,
                pointBackgroundColor: '#9b99f3',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 4,
                fill: true,
                backgroundColor: gradient,
                tension: 0.4
            }];

            if (valuesMin) {
                datasets.push({
                    label: 'Low',
                    data: valuesMin,
                    borderColor: '#60a5fa',
                    borderDash: [5, 5],
                    borderWidth: 2,
                    pointBackgroundColor: '#60a5fa',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 3,
                    fill: false,
                    tension: 0.4
                });
            }

            tempChartInstance = new Chart(ctx, {
                type: 'line',
                data: { labels, datasets },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: Boolean(valuesMin),
                            labels: { color: tickColor, font: { family: "'Poppins', sans-serif", size: 11 } }
                        },
                        tooltip: {
                            callbacks: {
                                label: function (ctxItem) {
                                    return ctxItem.dataset.label + ': ' + ctxItem.parsed.y + '°' + getSettings().unit;
                                }
                            }
                        }
                    },
                    scales: {
                        y: {
                            display: true,
                            min: minVal,
                            max: maxVal,
                            grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)' },
                            ticks: {
                                color: tickColor,
                                font: { family: "'Poppins', sans-serif", size: 11 },
                                callback: (v) => v + '°'
                            }
                        },
                        x: {
                            grid: { display: false },
                            ticks: {
                                color: tickColor,
                                font: { family: "'Poppins', sans-serif", size: 11 }
                            }
                        }
                    }
                }
            });
        }

        async function loadAnalyticsPage(cityOverride) {
            const city = cityOverride || getActiveCity();
            const titleEl = document.getElementById('analyticsCityTitle');
            if (titleEl) titleEl.textContent = city.name + (city.country ? ', ' + city.country : '');

            try {
                const data = await fetchWeatherFull(city.lat, city.lon, 7);
                cachedAnalyticsData = data;
                const c = data.current;
                const d = data.daily;
                const [label, icon] = weatherInfo(c.weather_code, c.is_day);

                const hero = document.getElementById('analyticsHeroCard');
                if (hero) hero.style.background = bgFor(c.weather_code, c.is_day);

                const tempEl = document.getElementById('analyticsTemp');
                if (tempEl) {
                    const s = getSettings();
                    tempEl.innerHTML = '<i class="fa-solid ' + icon + '"></i> ' + convertTemp(c.temperature_2m) + '<span>°' + s.unit + '</span>';
                }

                const dtEl = document.getElementById('analyticsDateTime');
                if (dtEl) {
                    const dayStr = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: data.timezone });
                    dtEl.textContent = dayStr + ', ' + formatClock(new Date(), data.timezone);
                }

                const descEl = document.getElementById('analyticsDesc');
                if (descEl) descEl.innerHTML = '<i class="fa-solid ' + icon + '"></i> ' + esc(label);

                document.getElementById('anPrecip').textContent = (c.precipitation_probability ?? d.precipitation_probability_max?.[0] ?? 0) + '%';
                document.getElementById('anHumidity').textContent = c.relative_humidity_2m + '%';
                document.getElementById('anWind').textContent = Math.round(c.wind_speed_10m) + ' km/h';
                document.getElementById('anSunrise').innerHTML = '<i class="fa-solid fa-sun"></i> ' + formatIsoClock(d.sunrise?.[0]);
                document.getElementById('anSunset').innerHTML = '<i class="fa-solid fa-moon"></i> ' + formatIsoClock(d.sunset?.[0]);

                // Chance of Rain bars (next 7 slots spaced by 2h)
                const rainList = document.getElementById('rainList');
                if (rainList) {
                    const curPrefix = (c.time || '').slice(0, 13);
                    let startIdx = data.hourly.time.findIndex(t => t.startsWith(curPrefix));
                    if (startIdx < 0) startIdx = 0;
                    let rainHtml = '';
                    for (let i = 0; i < 7; i++) {
                        const idx = startIdx + i * 2;
                        if (idx < data.hourly.time.length) {
                            const prob = data.hourly.precipitation_probability?.[idx] ?? 0;
                            const timeLabel = i === 0 ? 'Now' : formatIsoClock(data.hourly.time[idx]);
                            rainHtml += '<div class="rain-item"><span>' + esc(timeLabel) + '</span>'
                                + '<div class="bar-bg"><div class="bar-fill" style="width:' + prob + '%;"></div></div>'
                                + '<span class="rain-pct">' + prob + '%</span></div>';
                        }
                    }
                    rainList.innerHTML = rainHtml;
                }

                // 3 Days Forecast
                const f3Box = document.getElementById('analytics3Day');
                if (f3Box) {
                    let f3Html = '';
                    for (let i = 1; i <= 3 && i < d.time.length; i++) {
                        const dayName = new Date(d.time[i] + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' });
                        const [dLabel, dIcon] = weatherInfo(d.weather_code[i], 1);
                        const isHighlight = i % 2 === 1;
                        f3Html += '<div class="f-card' + (isHighlight ? ' active' : '') + '">'
                            + '<div class="f-temp' + (!isHighlight ? ' active-sub' : '') + '">'
                            + '<i class="fa-solid fa-arrow-up"></i> ' + formatTemp(d.temperature_2m_max[i])
                            + ' <i class="fa-solid fa-arrow-down"></i> ' + formatTemp(d.temperature_2m_min[i]) + '</div>'
                            + '<div class="f-desc"><i class="fa-solid ' + dIcon + '"></i> ' + esc(dayName)
                            + '<br><span>' + esc(dLabel) + '</span></div>'
                            + '</div>';
                    }
                    f3Box.innerHTML = f3Html;
                }

                renderAnalyticsChart(data, currentTab);
            } catch (err) {
                console.error(err);
                showToast('Gagal memuat analitik cuaca', 'error');
            }
        }

        const chartTabs = document.getElementById('chartTabs');
        if (chartTabs) {
            chartTabs.addEventListener('click', function (e) {
                const btn = e.target.closest('.chart-tab');
                if (!btn) return;
                currentTab = btn.dataset.tab;
                chartTabs.querySelectorAll('.chart-tab').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                if (cachedAnalyticsData) renderAnalyticsChart(cachedAnalyticsData, currentTab);
            });
        }

        window.__reloadClouddyPage = function () {
            renderCityPills('analyticsCityPills', loadAnalyticsPage);
            loadAnalyticsPage();
        };
        renderCityPills('analyticsCityPills', loadAnalyticsPage);
        loadAnalyticsPage();
    }

    // -----------------------------------------
    // PAGE 5: CALENDAR (calendar.html)
    // -----------------------------------------
    const calendarPage = document.getElementById('calendarPage');
    if (calendarPage) {
        const calGrid = document.getElementById('calGrid');
        const calMonthYear = document.getElementById('calMonthYear');
        const eventsList = document.getElementById('eventsList');
        const selectedDateLabel = document.getElementById('selectedDateLabel');
        const showAllEventsBtn = document.getElementById('showAllEventsBtn');
        const searchEventsInput = document.getElementById('calendarSearchInput');
        const eventModal = document.getElementById('eventModal');
        const eventForm = document.getElementById('eventForm');

        const now = new Date();
        let viewYear = now.getFullYear();
        let viewMonth = now.getMonth();
        let selectedDateStr = null;
        let forecastByDate = {};

        function toIsoDate(y, m, d) {
            return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        }

        function loadEvents() {
            try {
                const raw = localStorage.getItem('clouddy_events');
                if (raw) return JSON.parse(raw);
            } catch (e) { /* seed below */ }
            const y = now.getFullYear(), m = now.getMonth();
            const d1 = Math.min(now.getDate() + 1, 28);
            const d2 = Math.min(now.getDate() + 3, 28);
            const d3 = Math.min(now.getDate() + 7, 28);
            const seeded = [
                { id: 1, title: 'Project Weather Review', date: toIsoDate(y, m, d1), time: '10:00' },
                { id: 2, title: 'Outdoor Picnic', date: toIsoDate(y, m, d2), time: '13:00' },
                { id: 3, title: 'Weekend Hiking', date: toIsoDate(y, m, d3), time: '07:30' }
            ];
            localStorage.setItem('clouddy_events', JSON.stringify(seeded));
            return seeded;
        }

        function saveEvents(list) {
            localStorage.setItem('clouddy_events', JSON.stringify(list));
        }

        async function loadCalendarForecast() {
            const city = getActiveCity();
            try {
                const data = await fetchWeatherFull(city.lat, city.lon, 16);
                const map = {};
                data.daily.time.forEach((dateStr, idx) => {
                    map[dateStr] = {
                        code: data.daily.weather_code[idx],
                        max: data.daily.temperature_2m_max[idx]
                    };
                });
                forecastByDate = map;
                renderEvents();
            } catch (e) { /* optional enhancement */ }
        }

        function renderCalendar() {
            const events = loadEvents();
            const eventDates = new Set(events.map(ev => ev.date));
            const monthName = new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            calMonthYear.textContent = monthName;

            const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            let html = weekdays.map(w => '<div class="cal-weekday">' + w + '</div>').join('');

            const firstDay = new Date(viewYear, viewMonth, 1).getDay();
            const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
            const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
            const todayIso = toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());

            for (let i = firstDay - 1; i >= 0; i--) {
                html += '<div class="cal-day prev-month">' + (prevMonthDays - i) + '</div>';
            }

            for (let d = 1; d <= daysInMonth; d++) {
                const iso = toIsoDate(viewYear, viewMonth, d);
                const classes = ['cal-day'];
                if (iso === todayIso) classes.push('current-day');
                if (iso === selectedDateStr) classes.push('selected-day');
                if (eventDates.has(iso)) classes.push('has-event');
                html += '<div class="' + classes.join(' ') + '" data-date="' + iso + '">'
                    + d
                    + (eventDates.has(iso) ? '<div class="event-dot"></div>' : '')
                    + '</div>';
            }

            const totalCells = firstDay + daysInMonth;
            const trailing = (7 - (totalCells % 7)) % 7;
            for (let d = 1; d <= trailing; d++) {
                html += '<div class="cal-day prev-month">' + d + '</div>';
            }

            calGrid.innerHTML = html;
        }

        function renderEvents() {
            const events = loadEvents().slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
            const query = (searchEventsInput?.value || '').trim().toLowerCase();

            const filtered = events.filter(ev => {
                if (selectedDateStr && ev.date !== selectedDateStr) return false;
                if (query && !ev.title.toLowerCase().includes(query) && !ev.date.includes(query)) return false;
                return true;
            });

            if (selectedDateStr) {
                selectedDateLabel.textContent = 'Events on ' + new Date(selectedDateStr + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                showAllEventsBtn.style.display = 'inline-block';
            } else {
                selectedDateLabel.textContent = query ? 'Filtered events' : 'All scheduled events';
                showAllEventsBtn.style.display = 'none';
            }

            if (!filtered.length) {
                eventsList.innerHTML = '<p class="empty-note">Belum ada acara' + (selectedDateStr ? ' pada tanggal ini' : '') + '. Klik + untuk menambah.</p>';
                return;
            }

            eventsList.innerHTML = filtered.map(ev => {
                const dObj = new Date(ev.date + 'T12:00:00');
                const mon = dObj.toLocaleDateString('en-US', { month: 'short' });
                const dayNum = String(dObj.getDate()).padStart(2, '0');
                const fc = forecastByDate[ev.date];
                const [wLabel, wIcon] = fc ? weatherInfo(fc.code, 1) : ['Forecast', 'fa-cloud-sun'];
                const wTemp = fc ? formatTemp(fc.max) : '--°';
                const timeDisplay = formatIsoClock(ev.date + 'T' + ev.time);

                return '<div class="event-card' + (selectedDateStr === ev.date ? ' active-event' : '') + '">'
                    + '<div class="event-date"><span>' + esc(mon) + '</span><h4>' + esc(dayNum) + '</h4></div>'
                    + '<div class="event-details"><h4>' + esc(ev.title) + '</h4>'
                    + '<p><i class="fa-regular fa-clock"></i> ' + esc(timeDisplay) + '</p></div>'
                    + '<div class="event-weather" title="' + esc(wLabel) + '"><i class="fa-solid ' + wIcon + '"></i><span>' + esc(wTemp) + '</span></div>'
                    + '<button type="button" class="delete-event-btn" data-id="' + ev.id + '" title="Delete event" aria-label="Delete event"><i class="fa-regular fa-trash-can"></i></button>'
                    + '</div>';
            }).join('');
        }

        function openEventModal(prefillDate) {
            document.getElementById('evTitle').value = '';
            document.getElementById('evDate').value = prefillDate || selectedDateStr || toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
            document.getElementById('evTime').value = '10:00';
            eventModal.classList.add('open');
            setTimeout(() => document.getElementById('evTitle').focus(), 50);
        }

        function closeModal() {
            eventModal.classList.remove('open');
        }

        document.getElementById('calPrevBtn').addEventListener('click', () => {
            viewMonth--;
            if (viewMonth < 0) { viewMonth = 11; viewYear--; }
            renderCalendar();
        });
        document.getElementById('calNextBtn').addEventListener('click', () => {
            viewMonth++;
            if (viewMonth > 11) { viewMonth = 0; viewYear++; }
            renderCalendar();
        });
        document.getElementById('calTodayBtn').addEventListener('click', () => {
            viewYear = now.getFullYear();
            viewMonth = now.getMonth();
            selectedDateStr = null;
            renderCalendar();
            renderEvents();
        });

        calGrid.addEventListener('click', function (e) {
            const cell = e.target.closest('.cal-day[data-date]');
            if (!cell) return;
            const clicked = cell.dataset.date;
            selectedDateStr = selectedDateStr === clicked ? null : clicked;
            renderCalendar();
            renderEvents();
        });

        showAllEventsBtn.addEventListener('click', () => {
            selectedDateStr = null;
            renderCalendar();
            renderEvents();
        });

        eventsList.addEventListener('click', function (e) {
            const delBtn = e.target.closest('.delete-event-btn');
            if (!delBtn) return;
            const id = Number(delBtn.dataset.id);
            const next = loadEvents().filter(ev => ev.id !== id);
            saveEvents(next);
            renderCalendar();
            renderEvents();
            showToast('Acara dihapus');
        });

        if (searchEventsInput) searchEventsInput.addEventListener('input', renderEvents);

        document.getElementById('addEventBtn').addEventListener('click', () => openEventModal());
        document.getElementById('closeEventModal').addEventListener('click', closeModal);
        document.getElementById('cancelEventModal').addEventListener('click', closeModal);
        eventModal.addEventListener('click', (e) => { if (e.target === eventModal) closeModal(); });

        eventForm.addEventListener('submit', function (e) {
            e.preventDefault();
            const title = document.getElementById('evTitle').value.trim();
            const date = document.getElementById('evDate').value;
            const time = document.getElementById('evTime').value || '10:00';
            if (!title || !date) return;

            const events = loadEvents();
            events.push({ id: Date.now(), title, date, time });
            saveEvents(events);

            const parts = date.split('-');
            viewYear = parseInt(parts[0], 10);
            viewMonth = parseInt(parts[1], 10) - 1;
            selectedDateStr = date;

            closeModal();
            renderCalendar();
            renderEvents();
            showToast('Acara berhasil disimpan!');
        });

        renderCalendar();
        renderEvents();
        loadCalendarForecast();
    }

    // -----------------------------------------
    // PAGE 6: SETTINGS (settings.html)
    // -----------------------------------------
    const settingsPage = document.getElementById('settingsPage');
    if (settingsPage) {
        const nameInput = document.getElementById('profileName');
        const emailInput = document.getElementById('profileEmail');
        const locInput = document.getElementById('profileLocation');
        const editAvatar = document.getElementById('editAvatar');
        const avatarUpload = document.getElementById('avatarUpload');
        const changePhotoBtn = document.getElementById('changePhotoBtn');
        const resetPhotoBtn = document.getElementById('resetPhotoBtn');
        const notifDaily = document.getElementById('notifDaily');
        const notifSevere = document.getElementById('notifSevere');
        const notifRain = document.getElementById('notifRain');
        const saveBtn = document.getElementById('saveSettingsBtn');
        const resetBtn = document.getElementById('resetSettingsBtn');
        const searchSettingsInput = document.getElementById('settingsSearchInput');

        let pendingAvatar = null;

        function populateSettingsForm() {
            const s = getSettings();
            nameInput.value = s.name;
            emailInput.value = s.email;
            locInput.value = s.location;
            pendingAvatar = s.avatar || '';
            editAvatar.src = getAvatarUrl(s);

            const unitRadio = document.querySelector('input[name="temp"][value="' + s.unit + '"]');
            if (unitRadio) unitRadio.checked = true;

            const timeRadio = document.querySelector('input[name="time"][value="' + s.timeFormat + '"]');
            if (timeRadio) timeRadio.checked = true;

            notifDaily.checked = Boolean(s.notifDaily);
            notifSevere.checked = Boolean(s.notifSevere);
            notifRain.checked = Boolean(s.notifRain);
        }

        changePhotoBtn.addEventListener('click', () => avatarUpload.click());

        avatarUpload.addEventListener('change', function () {
            const file = avatarUpload.files?.[0];
            if (!file) return;
            if (file.size > 1024 * 1024) {
                showToast('Ukuran foto maksimal 1 MB', 'error');
                return;
            }
            const reader = new FileReader();
            reader.onload = function (ev) {
                pendingAvatar = ev.target.result;
                editAvatar.src = pendingAvatar;
            };
            reader.readAsDataURL(file);
        });

        resetPhotoBtn.addEventListener('click', () => {
            pendingAvatar = '';
            const tempS = Object.assign({}, getSettings(), { name: nameInput.value, avatar: '' });
            editAvatar.src = getAvatarUrl(tempS);
        });

        saveBtn.addEventListener('click', async function () {
            const selectedUnit = document.querySelector('input[name="temp"]:checked')?.value || 'C';
            const selectedTime = document.querySelector('input[name="time"]:checked')?.value || '12h';
            const next = {
                name: nameInput.value.trim() || DEFAULT_SETTINGS.name,
                email: emailInput.value.trim() || DEFAULT_SETTINGS.email,
                location: locInput.value.trim() || DEFAULT_SETTINGS.location,
                avatar: pendingAvatar || '',
                unit: selectedUnit,
                timeFormat: selectedTime,
                notifDaily: notifDaily.checked,
                notifSevere: notifSevere.checked,
                notifRain: notifRain.checked
            };

            saveSettings(next);
            editAvatar.src = getAvatarUrl(next);
            syncHeaderProfile();

            // Resolve Default City to active city if provided
            const cityQuery = next.location.split(',')[0].trim();
            if (cityQuery.length >= 2) {
                try {
                    const results = await searchGeocoding(cityQuery);
                    if (results.length) {
                        setActiveCity({
                            name: results[0].name,
                            country: results[0].country_code || '',
                            lat: results[0].latitude,
                            lon: results[0].longitude
                        });
                    }
                } catch (e) { /* keep existing active city if offline */ }
            }

            showToast('Pengaturan berhasil disimpan!');
        });

        resetBtn.addEventListener('click', function () {
            saveSettings(DEFAULT_SETTINGS);
            localStorage.removeItem('theme');
            document.documentElement.removeAttribute('data-theme');
            if (themeToggle) themeToggle.checked = false;
            populateSettingsForm();
            syncHeaderProfile();
            showToast('Pengaturan dikembalikan ke default');
        });

        if (searchSettingsInput) {
            searchSettingsInput.addEventListener('input', function () {
                const q = searchSettingsInput.value.trim().toLowerCase();
                document.querySelectorAll('.settings-card[data-setting-group]').forEach(card => {
                    const text = (card.dataset.settingGroup + ' ' + card.textContent).toLowerCase();
                    card.style.display = !q || text.includes(q) ? '' : 'none';
                });
            });
        }

        populateSettingsForm();
    }
});
