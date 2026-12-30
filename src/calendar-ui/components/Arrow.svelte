<script lang="ts">
  import { Platform } from "obsidian";
  import { actionButton } from "src/ui/nativeControls";
  export let onClick: () => void;
  export let tooltip: string;
  export let direction: "left" | "right";
</script>

<div
  class="arrow"
  class:is-mobile={Platform.isMobile}
  use:actionButton={{ click: onClick, label: tooltip, icon: "chevron-" + direction }}
>
</div>

<style>
  .arrow {
    align-items: center;
    cursor: pointer;
    display: flex;
    justify-content: center;
    width: 24px;
  }

  .arrow.is-mobile {
    width: 32px;
  }

</style>
