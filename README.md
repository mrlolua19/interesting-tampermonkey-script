# tampermonkey-Strum-Ai

## **THIS IS FOR EDUCATIONAL PURPOSEES ONLY, I DO NOT CONDONE CHEATING IN ANY WAY**

It was interesting for me if there was a way to get around Strum. Sadly, there was too much security, so I decided to go another way. This is overall just a simple scraper of questions, which are then getting sent to a lllm and it returns an answer. 

Also there are some Quality of Life stuff, for example, this code that you can just paste into the console window and it will automatically skip all the boring waiting time between the dialogues.
```js
(function() {
    const _setTimeout = window.setTimeout;
    window.setTimeout = function(fn, t) {
        return _setTimeout(fn, Math.min(t, 1));
    };

    const _setInterval = window.setInterval;
    window.setInterval = function(fn, t) {
        return _setInterval(fn, Math.min(t, 1));
    };
})();
```

The menu looks like this:
![Logo](pic.png)


## **I REPEAT THAT THIS IS FOR EDUCATIONAL PURPOSES ONLY, I DO NOT SUPPORT THE USAGE OF THIS SCRIPT MALICIOUSLY**
