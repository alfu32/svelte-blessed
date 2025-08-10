<script>
    export let count = 0;
    export let title = 'Svelte → Blessed (SSR mapper)';
  </script>
  
  <div style="width:100%;height:100%;">
    <div style="top:0;left:0;border:line;padding:1">
      <span>{title}</span>
    </div>
  
    <div style="top:3;left:0;border:line;padding:1">
      <span>Count: {count}</span>
    </div>
  
    <div style="top:6;left:0">
      <span>Keys: [Space]=+1  [R]=reset  [Q/Esc/Ctrl-C]=quit</span>
    </div>
  </div>
  