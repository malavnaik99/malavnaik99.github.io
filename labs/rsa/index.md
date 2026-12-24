---
css: rsa
layout: default
title: "BREAK RSA: the encryption challenge"
seo_title: "BREAK RSA: an encryption game"
permalink: /labs/rsa/
redirect_from: /rsa/   # short address to say in videos: malavnaik.com/rsa
wide: true
description: "A browser game by Malav Naik: try to break RSA encryption level by level, from a four-digit number you can crack by hand to the real 617-digit RSA-2048 challenge. Real maths, measured on your device."
---
<p class="label">Labs · Game</p>
<h1>BREAK RSA: the encryption challenge</h1>
<p class="lead" style="max-width:44rem">Multiplying two primes is easy. Undoing it is the lock behind RSA encryption, first published in 1977. Try to break it, level by level, from a number you can crack by hand to the real 617-digit RSA-2048.</p>

<div class="sandbox-card" id="game">
  <p class="label">Game · 7 levels + a daily lock</p>
  <h2>Throw prime atoms. Crack the lock. Read the secret.</h2>
  <p class="small muted">Every number is real: new primes every round, a genuine (textbook) RSA encryption of the message, and speeds measured on your own device. Nothing is sent anywhere; your stars stay in this browser. Play the <b>Daily lock</b> to get the same lock as everyone else today and share your score.</p>
  <div class="island" data-island="rsa">
    <button class="btn btn-accent" type="button" data-island-load>Start the game</button>
    <noscript><p class="small">This game needs JavaScript.</p></noscript>
  </div>
</div>

{% include youtube.html key="rsa" %}

<section class="lab" aria-labelledby="rsa-real">
  <h2 id="rsa-real">What's real here, and what's simplified</h2>
  <ul>
    <li><b>Real:</b> every number. The game multiplies, divides and decrypts with exact whole-number maths (JavaScript BigInt). The speeds and time estimates are measured on your device while you play.</li>
    <li><b>Real:</b> the last level uses the actual RSA-2048 challenge number, and the RSA-896 check uses the two primes published when it was factored on 19 September 2026.</li>
    <li><b>Simplified:</b> real RSA adds random padding to every message and uses numbers of 2,048 bits or more. The game leaves out the padding so you can see the maths. Don't use it to protect anything.</li>
    <li><b>A metaphor:</b> primes drawn as atoms and numbers as crystals is a picture, not physics. The maths underneath is exact.</li>
    <li><b>Simplified:</b> the game uses trial division and Pollard's rho. The record-setting method is the General Number Field Sieve, which is far faster on big numbers but still nowhere near fast enough for RSA-2048.</li>
  </ul>
</section>

<section class="lab" aria-labelledby="rsa-news">
  <h2 id="rsa-news">Did AI just break RSA?</h2>
  <p>Not in public. As of 30 November 2026, nobody has published a factorisation of RSA-2048. What did happen in September 2026: AI agents helped factor two record RSA challenge numbers, the 260-digit RSA-260 and the 270-digit RSA-896. In both cases the AI did the engineering, porting existing factoring software (CADO-NFS) to graphics cards and running it at scale. It did not find a new algorithm. Meanwhile, the long-term plan is already set: NIST's final transition guidance deprecates RSA after 2030 and disallows it after 2035, in favour of post-quantum algorithms such as ML-KEM.</p>
  <p class="small muted">Sources: <a href="https://saweis.net/posts/rsa-896.html">RSA-896 (S. Weis, 2026)</a> · <a href="https://cognition.com/blog/factoring-rsa-260">Factoring RSA-260 (E. Lu, Cognition, 2026)</a> · <a href="https://csrc.nist.gov/pubs/ir/8547/final">NIST IR 8547 (final, October 2026)</a> · <a href="https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards">NIST post-quantum standards (2024)</a> · <a href="https://people.csail.mit.edu/rivest/pubs/RSA78.bib.txt">Rivest, Shamir &amp; Adleman (1978)</a></p>
  <p class="small muted">Sound: the music and effects use recorded instrument samples from the FluidR3_GM soundfont, released under the <a href="https://creativecommons.org/licenses/by/3.0/us/">Creative Commons Attribution 3.0 licence</a>, via <a href="https://github.com/gleitz/midi-js-soundfonts">MIDI.js Soundfonts</a>.</p>
  <p><a href="{{ '/labs/' | relative_url }}">← All Labs</a></p>
</section>
