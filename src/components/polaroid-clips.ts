/**
 * Mini clips in the "Für wen" polaroids: hovering a field chip (desktop) or tapping it (phones)
 * plays the field's clip in the first polaroid instead of the photo, and its caption shows the
 * field's name. Leaving the chip (or a second tap, or a tap elsewhere) brings the photo back.
 * The clips load only when asked for (preload none). If a clip cannot play, the photo stays.
 * With reduced motion or data saver there are no clips.
 */
export function initPolaroidClips(root: ParentNode = document): void {
  const polaroid = root.querySelector<HTMLElement>('[data-clip-polaroid]');
  const video = polaroid?.querySelector<HTMLVideoElement>('.polaroid__clip');
  const caption = polaroid?.querySelector<HTMLElement>('.polaroid__caption');
  const chips = [...root.querySelectorAll<HTMLElement>('[data-clip]')];
  if (!polaroid || !video || !caption || !chips.length) return;
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || saveData) return;

  let active: HTMLElement | null = null;
  const src = (clip: string) => `/film/clip-${clip}.mp4`;

  const hide = () => {
    active = null;
    polaroid.classList.remove('is-clip');
    video.pause();
  };
  const show = (chip: HTMLElement) => {
    active = chip;
    const want = src(chip.dataset.clip!);
    if (video.getAttribute('src') !== want) video.src = want;
    const name = chip.textContent?.trim() ?? '';
    const reveal = () => {
      if (active !== chip) return;
      caption.textContent = name;
      polaroid.classList.add('is-clip');
    };
    if (!video.paused && video.readyState >= 2) reveal();
    else video.addEventListener('playing', reveal, { once: true });
    video.play().catch(() => {
      /* clip missing or blocked: the photo stays */
    });
  };
  video.addEventListener('error', hide);

  const hover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  for (const chip of chips) {
    if (hover) {
      chip.addEventListener('pointerenter', () => show(chip));
      chip.addEventListener('pointerleave', () => active === chip && hide());
      // keyboard: focus plays, leaving the chip stops
      chip.addEventListener('focus', () => show(chip));
      chip.addEventListener('blur', () => active === chip && hide());
    } else {
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        if (active === chip) hide();
        else show(chip);
      });
    }
  }
  if (!hover) document.addEventListener('click', () => active && hide());
}
