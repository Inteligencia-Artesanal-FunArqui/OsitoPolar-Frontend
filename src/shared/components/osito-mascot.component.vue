<script>
/**
 * @component OpOsitoMascot
 * @description "Osito", an original polar bear cub drawn as inline SVG. One pose per `state`;
 * motion is CSS only (transform/opacity) and switches off under prefers-reduced-motion,
 * leaving a static pose per state.
 */
const STATES = ['idle', 'wave', 'search', 'sleep', 'alarm', 'celebrate', 'think', 'lost', 'peek'];
let seq = 0;

export default {
  name: 'OpOsitoMascot',
  props: {
    state: { type: String, default: 'idle', validator: (v) => STATES.includes(v) },
    size: { type: [Number, String], default: 160 },
    // accessible name; without it the mascot is decorative and hidden from assistive tech
    label: { type: String, default: '' }
  },
  data() {
    seq += 1;
    return { uid: `osito-${seq}`, blinkDelay: `${-(seq * 1.7 % 5).toFixed(1)}s` };
  },
  computed: {
    safeState() { return STATES.includes(this.state) ? this.state : 'idle'; }
  }
};
</script>

<template>
  <svg
    :class="['osito', `osito--${safeState}`]"
    :width="size" :height="size" viewBox="0 0 200 200"
    :style="{ '--bd': blinkDelay }"
    :role="label ? 'img' : undefined"
    :aria-hidden="label ? undefined : 'true'"
    :aria-labelledby="label ? `${uid}-t` : undefined"
    focusable="false"
  >
    <title v-if="label" :id="`${uid}-t`">{{ label }}</title>
    <defs>
      <radialGradient :id="`${uid}-b`" cx=".35" cy=".28" r=".85">
        <stop offset="0" stop-color="#fff" /><stop offset=".55" stop-color="#F6FAFD" /><stop offset="1" stop-color="#CBDDEA" />
      </radialGradient>
      <radialGradient :id="`${uid}-a`" cx=".35" cy=".25" r=".9">
        <stop offset="0" stop-color="#F6FAFD" /><stop offset="1" stop-color="#C3D6E4" />
      </radialGradient>
    </defs>

    <ellipse class="ground" cx="100" cy="190" rx="54" ry="6" />

    <g class="mv">
      <g class="br">
        <!-- body + feet -->
        <ellipse cx="74" cy="184" rx="17" ry="8" :fill="`url(#${uid}-a)`" />
        <ellipse cx="126" cy="184" rx="17" ry="8" :fill="`url(#${uid}-a)`" />
        <ellipse cx="100" cy="148" rx="46" ry="38" :fill="`url(#${uid}-b)`" />
        <ellipse cx="100" cy="158" rx="27" ry="22" fill="#fff" opacity=".7" />
        <!-- scarf -->
        <path class="scarf" d="M60 118 Q100 140 140 118 L142 131 Q100 153 58 131 Z" />
        <rect class="scarf" x="118" y="132" width="15" height="28" rx="7" transform="rotate(-8 125 146)" />
        <path d="M66 123 Q100 142 134 123" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.5" stroke-linecap="round" />

        <!-- head -->
        <g class="head">
          <g class="ear ear-l"><circle cx="58" cy="56" r="18" :fill="`url(#${uid}-b)`" /><circle class="ear-in" cx="58" cy="57" r="9" /></g>
          <g class="ear ear-r"><circle cx="142" cy="56" r="18" :fill="`url(#${uid}-b)`" /><circle class="ear-in" cx="142" cy="57" r="9" /></g>
          <ellipse cx="100" cy="86" rx="52" ry="45" :fill="`url(#${uid}-b)`" />
          <ellipse class="blush" cx="70" cy="99" rx="9" ry="5.5" />
          <ellipse class="blush" cx="130" cy="99" rx="9" ry="5.5" />
          <ellipse cx="100" cy="100" rx="23" ry="17" fill="#E4EEF6" />
          <ellipse class="ink" cx="100" cy="92" rx="8" ry="5.5" />
          <ellipse cx="97.5" cy="90.5" rx="2.6" ry="1.4" fill="#fff" opacity=".55" />
          <path class="line m-smile" d="M100 97 V102 M100 102 Q94 109 88 104 M100 102 Q106 109 112 104" />
          <ellipse class="ink m-o" cx="100" cy="108" rx="5" ry="6.5" />

          <g class="look">
            <g class="eyes-open">
              <g class="blink">
                <ellipse class="ink" cx="82" cy="78" rx="5.2" ry="6.4" /><ellipse class="ink" cx="118" cy="78" rx="5.2" ry="6.4" />
                <circle cx="83.8" cy="75.6" r="1.9" fill="#fff" /><circle cx="119.8" cy="75.6" r="1.9" fill="#fff" />
              </g>
            </g>
          </g>
          <path class="line eyes-sleep" d="M76 79 Q82 85 88 79 M112 79 Q118 85 124 79" />
          <path class="line eyes-happy" d="M76 82 Q82 74 88 82 M112 82 Q118 74 124 82" />
          <path class="line brows" d="M75 68 L89 63 M125 68 L111 63" />
        </g>

        <!-- arms sit in front so they can cover the face (peek) -->
        <ellipse class="arm arm-l" cx="62" cy="148" rx="11" ry="28" :fill="`url(#${uid}-a)`" />
        <ellipse class="arm arm-r" cx="138" cy="148" rx="11" ry="28" :fill="`url(#${uid}-a)`" />
      </g>
    </g>

    <!-- accessories: fade/scale in per state -->
    <g class="acc a-search"><g class="mag">
      <circle cx="154" cy="116" r="15" fill="#D3E7F5" fill-opacity=".55" stroke="#1F5F8B" stroke-width="4.5" />
      <path d="M165 127 L176 142" stroke="#1F5F8B" stroke-width="6" stroke-linecap="round" />
    </g></g>

    <g class="acc a-sleep">
      <path class="z z1" d="M146 56 h9 l-9 10 h9" /><path class="z z2" d="M160 40 h11 l-11 12 h11" /><path class="z z3" d="M176 20 h13 l-13 14 h13" />
    </g>

    <g class="acc a-think">
      <circle class="bub" cx="142" cy="52" r="3.5" /><circle class="bub" cx="150" cy="42" r="5" />
      <ellipse class="bub" cx="168" cy="24" rx="24" ry="15" />
      <circle class="dot d1" cx="158" cy="24" r="3" /><circle class="dot d2" cx="168" cy="24" r="3" /><circle class="dot d3" cx="178" cy="24" r="3" />
    </g>

    <g class="acc a-alarm">
      <path class="alert-mark" d="M38 50 L28 44 M34 68 L23 68 M162 50 L172 44 M166 68 L177 68" />
    </g>

    <g class="acc a-lost">
      <rect x="127" y="124" width="38" height="28" rx="4" fill="#F6FAFD" stroke="#1F5F8B" stroke-width="2.5" />
      <path d="M140 124 V152 M152 124 V152" stroke="#A3C8DF" stroke-width="2" />
      <path d="M131 146 Q137 134 143 141 T161 130" fill="none" stroke="#1F5F8B" stroke-width="2" stroke-dasharray="3 3" />
      <path d="M158 127 l6 6 M164 127 l-6 6" stroke="#B3261E" stroke-width="2.4" stroke-linecap="round" />
    </g>

    <g class="acc a-celebrate">
      <g transform="translate(40 52)"><path class="sp sp1 sa" d="M0-9Q0 0 9 0Q0 0 0 9Q0 0-9 0Q0 0 0-9Z" /></g>
      <g transform="translate(160 46)"><path class="sp sp2 sb" d="M0-9Q0 0 9 0Q0 0 0 9Q0 0-9 0Q0 0 0-9Z" /></g>
      <g transform="translate(22 104)"><path class="sp sp3 sc" d="M0-7Q0 0 7 0Q0 0 0 7Q0 0-7 0Q0 0 0-7Z" /></g>
      <g transform="translate(178 100)"><path class="sp sp4 sa" d="M0-7Q0 0 7 0Q0 0 0 7Q0 0-7 0Q0 0 0-7Z" /></g>
      <g transform="translate(70 18)"><path class="sp sp5 sb" d="M0-7Q0 0 7 0Q0 0 0 7Q0 0-7 0Q0 0 0-7Z" /></g>
      <g transform="translate(132 16)"><path class="sp sp6 sc" d="M0-8Q0 0 8 0Q0 0 0 8Q0 0-8 0Q0 0 0-8Z" /></g>
    </g>
  </svg>
</template>

<style scoped>
.osito { display: inline-block; flex: none; overflow: visible; filter: drop-shadow(0 4px 6px rgba(31, 95, 139, 0.18)); }
.osito * { transform-box: fill-box; }
.ground { fill: rgba(31, 95, 139, 0.14); }
.ink { fill: var(--op-ink, #12303F); }
.scarf { fill: var(--op-primary-400, #3F83AE); }
.ear-in { fill: var(--op-primary-200, #A3C8DF); }
.blush { fill: var(--op-primary-200, #A3C8DF); opacity: 0.55; }
.line { fill: none; stroke: var(--op-ink, #12303F); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.z { fill: none; stroke: var(--op-primary-500, #1F5F8B); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
.bub { fill: #F6FAFD; stroke: var(--op-primary-300, #6BA3C6); stroke-width: 2; }
.dot { fill: var(--op-primary-500, #1F5F8B); }
.alert-mark { fill: none; stroke: var(--op-danger, #B3261E); stroke-width: 3.2; stroke-linecap: round; }
.sa { fill: #7FD6C8; } .sb { fill: #6BA3C6; } .sc { fill: #F59E0B; }

/* ---- pose defaults (also the reduced-motion pose) ---- */
.br { transform-origin: 50% 100%; }
.mv { transform-origin: 50% 100%; }
.head { transform-origin: 50% 100%; transition: transform 0.22s ease-out; }
.arm { transform-origin: 50% 10%; transition: transform 0.22s ease-out; }
.arm-l { transform: rotate(10deg); }
.arm-r { transform: rotate(-10deg); }
.look { transition: transform 0.22s ease-out; }
.ear { transform-origin: 50% 85%; }
.eyes-open, .eyes-sleep, .eyes-happy, .brows, .m-o { transition: opacity 0.15s ease-out; }
.eyes-sleep, .eyes-happy, .brows, .m-o { opacity: 0; }
.m-smile { transition: opacity 0.15s ease-out; }
.acc { opacity: 0; transform: scale(0.85); transform-origin: 50% 50%; transition: opacity 0.2s ease-out, transform 0.2s ease-out; }

.osito--wave .arm-r { transform: rotate(-140deg); }

.osito--search .head { transform: rotate(-5deg); }
.osito--search .arm-r { transform: rotate(-50deg); }
.osito--search .a-search, .osito--sleep .a-sleep, .osito--think .a-think, .osito--alarm .a-alarm,
.osito--lost .a-lost, .osito--celebrate .a-celebrate { opacity: 1; transform: scale(1); }

.osito--sleep .head { transform: rotate(4deg) translateY(2px); }
.osito--sleep .eyes-open, .osito--celebrate .eyes-open, .osito--peek .eyes-open { opacity: 0; }
.osito--sleep .eyes-sleep, .osito--celebrate .eyes-happy { opacity: 1; }

.osito--alarm .look { transform: scale(1.12); }
.osito--alarm .brows, .osito--alarm .m-o { opacity: 1; }
.osito--alarm .m-smile { opacity: 0; }

.osito--celebrate .arm-l { transform: rotate(150deg); }
.osito--celebrate .arm-r { transform: rotate(-150deg); }

.osito--think .head { transform: rotate(4deg); }
.osito--think .look { transform: translate(3px, -3px); }

.osito--lost .head { transform: rotate(-3deg); }
.osito--lost .look { transform: translateX(-4px); }
.osito--lost .arm-r { transform: rotate(-22deg); }

.osito--peek .arm-l { transform: rotate(-152deg); }
.osito--peek .arm-r { transform: rotate(152deg); }

/* ---- motion: only when the user has not asked for less ---- */
@media (prefers-reduced-motion: no-preference) {
  .osito--idle .br, .osito--wave .br, .osito--search .br, .osito--think .br, .osito--lost .br, .osito--peek .br { animation: o-breathe 4s ease-in-out infinite; }
  .osito--sleep .br { animation: o-breathe 5.5s ease-in-out infinite; }
  .blink { transform-origin: 50% 50%; animation: o-blink 5.5s ease-in-out var(--bd, 0s) infinite; }

  .osito--wave .arm-r { animation: o-wave 2.4s ease-in-out forwards; }
  .osito--search .head { animation: o-tilt 3.6s ease-in-out infinite; }
  .osito--search .mag { animation: o-sweep 3.6s ease-in-out infinite; }
  .osito--sleep .z { animation: o-float 3s ease-out infinite; }
  .osito--sleep .z2 { animation-delay: 0.6s; } .osito--sleep .z3 { animation-delay: 1.2s; }
  .osito--alarm .mv { animation: o-shiver 0.5s ease-in-out 2; }
  .osito--alarm .ear-l { animation: o-twitch-l 0.5s ease-in-out 2; }
  .osito--alarm .ear-r { animation: o-twitch-r 0.5s ease-in-out 2; }
  .osito--celebrate .mv { animation: o-hop 0.85s ease-out 1; }
  .osito--celebrate .sp { animation: o-pop 1.3s ease-out 1 forwards; }
  .osito--celebrate .sp2 { animation-delay: 0.08s; } .osito--celebrate .sp3 { animation-delay: 0.16s; }
  .osito--celebrate .sp4 { animation-delay: 0.24s; } .osito--celebrate .sp5 { animation-delay: 0.32s; } .osito--celebrate .sp6 { animation-delay: 0.4s; }
  .osito--think .dot { animation: o-dot 1.4s ease-in-out infinite; }
  .osito--think .d2 { animation-delay: 0.2s; } .osito--think .d3 { animation-delay: 0.4s; }
  .osito--lost .look { animation: o-look 4.5s ease-in-out infinite; }
  .osito--lost .head { animation: o-turn 4.5s ease-in-out infinite; }
}
@media (prefers-reduced-motion: reduce) {
  .osito *, .osito { transition: none; }
}

@keyframes o-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.02); } }
@keyframes o-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
@keyframes o-wave { 0% { transform: rotate(-10deg); } 15% { transform: rotate(-140deg); } 30% { transform: rotate(-115deg); } 45% { transform: rotate(-150deg); } 60% { transform: rotate(-115deg); } 75% { transform: rotate(-140deg); } 100% { transform: rotate(-10deg); } }
@keyframes o-tilt { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(-1deg); } }
@keyframes o-sweep { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-6px, -4px); } }
@keyframes o-float { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-10px); opacity: 0; } }
@keyframes o-shiver { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-2.5px); } 40% { transform: translateX(2.5px); } 60% { transform: translateX(-2px); } 80% { transform: translateX(2px); } }
@keyframes o-twitch-l { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(-9deg); } }
@keyframes o-twitch-r { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(9deg); } }
@keyframes o-hop { 0% { transform: translateY(0); } 28% { transform: translateY(-16px); } 55% { transform: translateY(0) scale(1.05, 0.95); } 75% { transform: translateY(-6px); } 100% { transform: translateY(0); } }
@keyframes o-pop { 0% { transform: scale(0); opacity: 0; } 35% { transform: scale(1.25); opacity: 1; } 70% { transform: scale(1); opacity: 1; } 100% { transform: scale(1); opacity: 0; } }
@keyframes o-dot { 0%, 100% { opacity: 0.25; } 40% { opacity: 1; } }
@keyframes o-look { 0%, 100% { transform: translateX(0); } 20%, 45% { transform: translateX(-5px); } 60%, 85% { transform: translateX(5px); } }
@keyframes o-turn { 0%, 100% { transform: rotate(0); } 20%, 45% { transform: rotate(-5deg); } 60%, 85% { transform: rotate(5deg); } }
</style>
