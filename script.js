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
});

