// Plays the feature clips only while they are on screen, and not at all
// when the visitor asks for reduced motion (the poster frame stays).
(function () {
	var clips = document.querySelectorAll('video.clip');
	if (!clips.length || !('IntersectionObserver' in window)) return;
	var still = window.matchMedia('(prefers-reduced-motion: reduce)');
	var seen = new IntersectionObserver(function (entries) {
		entries.forEach(function (e) {
			var v = e.target;
			if (e.isIntersecting && !still.matches) {
				if (v.preload !== 'auto') v.preload = 'auto';
				var p = v.play();
				if (p && p.catch) p.catch(function () {});
			} else {
				v.pause();
			}
		});
	}, { threshold: 0.35 });
	clips.forEach(function (v) { seen.observe(v); });

	// The ad pile in the no-ads card runs on CSS; this only starts it
	// once it is on screen, so it begins with a clean harbour.
	var stage = document.querySelector('.ads-stage');
	if (stage && !still.matches) {
		new IntersectionObserver(function (entries, obs) {
			if (entries[0].isIntersecting) {
				stage.classList.add('is-playing');
				obs.disconnect();
			}
		}, { threshold: 0.5 }).observe(stage);
	}
})();
