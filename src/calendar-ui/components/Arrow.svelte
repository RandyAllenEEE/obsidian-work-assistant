<script lang="ts">
  import { actionButton } from "src/ui/nativeControls";
  export let onClick: () => void;
  export let tooltip: string;
  export let direction: "left" | "right";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let isMobile = (window.app as any).isMobile;
</script>

<div
  class="arrow"
  class:is-mobile={isMobile}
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
