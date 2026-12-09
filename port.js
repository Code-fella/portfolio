(function () {
    var root = document.documentElement;
    var KEY = "theme";

    // Runs immediately (the script is in <head>) so the page never flashes the wrong theme
    function preferredTheme() {
        try {
            var saved = localStorage.getItem(KEY);
            if (saved === "light" || saved === "dark") return saved;
        } catch (e) {}
        return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";
    }
    root.dataset.theme = preferredTheme();

    document.addEventListener("DOMContentLoaded", function () {
        /* ---------- Theme toggle ---------- */
        var themeBtn = document.getElementById("themeToggle");

        function syncTheme() {
            themeBtn.setAttribute("aria-pressed", root.dataset.theme === "dark");
        }
        syncTheme();
        themeBtn.addEventListener("click", function () {
            root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
            try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) {}
            syncTheme();
        });
        /* ---------- Photo zoom: hover or focus on desktop, tap on touch screens ---------- */
var avatar = document.getElementById("avatarBtn");
if (avatar) {
    var touchOnly = window.matchMedia("(hover: none)");

    avatar.addEventListener("click", function (e) {
        if (!touchOnly.matches) return;      // desktop uses hover and keyboard focus instead
        e.stopPropagation();
        avatar.classList.toggle("is-zoomed");
    });
    document.addEventListener("click", function () {
        avatar.classList.remove("is-zoomed");
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            avatar.classList.remove("is-zoomed");
            avatar.blur();
        }
    });
    window.addEventListener("scroll", function () {
        avatar.classList.remove("is-zoomed");
    }, { passive: true });
}

        /* ---------- Avatar: large at the top, shrinks as you scroll ---------- */
        var SHRINK_DISTANCE = 160;   // pixels of scrolling it takes to reach the minimum size

        function updateAvatar() {
            var p = Math.max(0, 1 - window.scrollY / SHRINK_DISTANCE);
            root.style.setProperty("--avatar-p", p.toFixed(3));
        }

        /* ---------- Route map: the marker follows your scroll along the route ---------- */
        var nav = document.getElementById("nav");
        var links = nav ? Array.prototype.slice.call(nav.querySelectorAll("a")) : [];
        var sections = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
        var routeReady = links.length > 1 && sections.every(Boolean);

        var last = links.length - 1;
        var dots = links.map(function (a) { return a.querySelector(".stop"); });
        var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var fill, traveler;
        var current = 0;      // where the marker is drawn (it glides toward the target)
        var target = 0;       // where it should be, based on the scroll position
        var shown = -1;       // which stop is highlighted
        var raf = null;

        if (routeReady) {
            // The line and the marker are decorative, so they're added here instead of in the HTML
            var track = document.createElement("div");
            track.className = "track";
            track.setAttribute("aria-hidden", "true");
            fill = document.createElement("span");
            fill.className = "fill";
            track.appendChild(fill);

            var lane = document.createElement("div");
            lane.className = "lane";
            lane.setAttribute("aria-hidden", "true");
            traveler = document.createElement("span");
            traveler.className = "traveler";
            lane.appendChild(traveler);

            nav.insertBefore(track, nav.firstChild);
            nav.appendChild(lane);
        }

        // 0 = Home ... last = Contact, with fractions in between while you scroll
        function progress() {
            var y = window.scrollY;
            var max = Math.max(0, root.scrollHeight - window.innerHeight);

            // The scroll position at which each section sits just under the header
            var anchors = sections.map(function (s) {
                var margin = parseFloat(getComputedStyle(s).scrollMarginTop) || 0;
                var top = s.getBoundingClientRect().top + y - margin;
                return Math.min(Math.max(top, 0), max);
            });

            var i = 0;
            for (var k = 0; k < anchors.length; k++) {
                if (y >= anchors[k] - 1) i = k;
            }
            if (i >= last) return last;

            var span = anchors[i + 1] - anchors[i];
            return span > 0 ? i + Math.min(1, Math.max(0, (y - anchors[i]) / span)) : i;
        }

        function render(v) {
            var pct = (v / last) * 100;
            fill.style.width = pct + "%";
            traveler.style.left = pct + "%";
            dots.forEach(function (dot, i) {
                if (dot) dot.classList.toggle("is-passed", v >= i - 0.02);
            });
        }

        function highlight(index) {
            if (index === shown) return;
            shown = index;
            links.forEach(function (a, i) {
                if (i === index) a.setAttribute("aria-current", "true");
                else a.removeAttribute("aria-current");
            });
        }

        function frame() {
            raf = null;
            current = reduced ? target : current + (target - current) * 0.2;
            if (Math.abs(target - current) < 0.002) current = target;
            render(current);
            if (current !== target) raf = requestAnimationFrame(frame);
        }

        function updateRoute() {
            if (!routeReady) return;
            target = progress();
            highlight(Math.round(target));
            if (!raf) raf = requestAnimationFrame(frame);
        }

        /* One scroll handler for the avatar and the route */
        var ticking = false;
        function onScroll() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(function () {
                ticking = false;
                updateAvatar();
                updateRoute();
            });
        }

        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        window.addEventListener("load", onScroll);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(onScroll);

        // Start in the right place (for example when the page is reloaded halfway down)
        updateAvatar();
        if (routeReady) {
            target = current = progress();
            render(current);
            highlight(Math.round(target));
        }

        /* ---------- Contact form: opens the visitor's email app with the message filled in ---------- */
        var form = document.getElementById("contactForm");
        if (form) {
            var status = document.getElementById("formStatus");
            form.addEventListener("submit", function (e) {
                e.preventDefault();
                var name = document.getElementById("name").value.trim();
                var email = document.getElementById("email").value.trim();
                var message = document.getElementById("message").value.trim();

                var subject = "Portfolio enquiry from " + name;
                var body = message + "\n\n" + name + "\n" + email;

                window.location.href =
                    "mailto:" + form.dataset.to +
                    "?subject=" + encodeURIComponent(subject) +
                    "&body=" + encodeURIComponent(body);

                status.textContent =
                    "Opening your email app. If nothing happens, email me directly at " +
                    form.dataset.to + ".";
            });
        }
    });
})();