<script lang="ts">
  import { onMount } from "svelte";

  import FlipUnit from "./FlipUnit.svelte";

  let now = window.moment();
  let timeStr = now.format("HHmmss"); // 123456

  let hours = timeStr.slice(0, 2);
  let minutes = timeStr.slice(2, 4);
  let seconds = timeStr.slice(4, 6);

  let visible = true;
  let container: HTMLElement;

  function update() {
    if (!visible) return;
    const m = window.moment();
    const s = m.format("HHmmss");
    if (s !== timeStr) {
      timeStr = s;
      hours = s.slice(0, 2);
      minutes = s.slice(2, 4);
      seconds = s.slice(4, 6);
    }
  }

  onMount(() => {
    // Visibility Check
    const observer = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
    });
    if (container) observer.observe(container);

    const interval = window.setInterval(update, 1000);

    return () => {
      window.clearInterval(interval);
      observer.disconnect();
    };
  });
</script>

<div class="flip-clock-wrapper wa-assistant-card">
  <div class="flip-clock-container" bind:this={container}>
    <div class="flip-group">
      <FlipUnit value={hours} />
      <span class="sep">:</span>
      <FlipUnit value={minutes} />
      <span class="sep seconds-sep">:</span>
      <div class="seconds-unit">
        <FlipUnit value={seconds} />
      </div>
    </div>
  </div>
</div>

<style>
  .flip-clock-wrapper {
    container-type: inline-size;
  }
  .flip-clock-container {
    display: flex;
    justify-content: center;
    padding: 10px;
    user-select: none;
  }
  .flip-group {
    display: flex;
    align-items: center;
    gap: clamp(3px, 2.5cqi, 8px);
  }
  .sep {
    font-size: clamp(16px, 8cqi, 24px);
    font-weight: bold;
    color: var(--text-muted);
    margin-top: -2px;
    padding: 0 2px;
  }

  @container (max-width: 210px) {
    .seconds-sep,
    .seconds-unit {
      display: none;
    }
  }
</style>
