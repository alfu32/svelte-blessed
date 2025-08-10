<script>
  import Counter from './Counter.svelte';
  export let count = 0;
  export let title = 'Svelte 4 (SSR) → Blessed';
</script>

<box style="width:100%;height:100%;">
  <!-- header box -->
  <box style="top:0;left:0;border:line;padding:1" label="Header">
    <text style="fg:yellow;bold:true">{title}</text>
  </box>

  <!-- counter section -->
  <box style="top:3;left:0;border:line;padding:1">
    <text>Count: {count}</text>
    <Counter name="coucou" value={count} />
  </box>

  <!-- hint line (styled text with fg and bold) -->
  <box style="top:6;left:0">
    <text style="fg:#eeee00;bold:true">
      Keys: [Space]=+1  [R]=reset  [Q/Esc/Ctrl-C]=quit
    </text>
  </box>
  <text top="0" left="40" tags={true} style="tags:true;bold:true"> {`{red-fg}Red{/red-fg} normal`} </text>

  <!-- list with items, and enhanced with scrollbar -->
  <list
    top="1"
    left="40"
    height="5"
    keys
    mouse
    vi
    scrollbar='{{"ch":" ","inverse":true}}'
    items='["alpha","beta","gamma"]'
  />

  <!-- progress bar with color and width -->
  <progressbar top="10" left="0" width="50%" value={30} style="fg:green;bg:black;" />
</box>
