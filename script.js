// ==UserScript==
// @name         Auto-clicker
// @namespace    http://tampermonkey.net/
// @version      5.0
// @match        https://strum.education/en/lesson/*
// @description  Helps with strum
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @run-at       document-start
// ==/UserScript==


(function() {
    'use strict';

    const LLM_API_TOKEN = "put_ur_own_token fro hugging face";

    // Capture originals immediately
    const _setTimeout = window.setTimeout;
    const _setInterval = window.setInterval;

    let settings = {
        autoContinue: true,
        highlightAnswer: true,
        autoSelect: true,
        autoAnswer: false,
        fastDialogues: true,
        skipVideo: false
    };

    try {
        const savedSettings = localStorage.getItem('strumAutoSettings');
        if (savedSettings) {
            settings = { ...settings, ...JSON.parse(savedSettings) };
        }
    } catch (e) {
        console.error('Failed to load settings:', e);
    }

    function saveSettings() {
        try {
            localStorage.setItem('strumAutoSettings', JSON.stringify(settings));
        } catch (e) {
            console.error('Failed to save settings:', e);
        }
    }

    // Apply fast dialogues immediately and aggressively
    function applyFastDialogues() {
        if (settings.fastDialogues) {
            (function() {
                // Cut all delays to 1ms
                const _setTimeout = window.setTimeout;
                window.setTimeout = function(fn, t) {
                    return _setTimeout(fn, Math.min(t, 1));
                };

                const _setInterval = window.setInterval;
                window.setInterval = function(fn, t) {
                    return _setInterval(fn, Math.min(t, 1));
                };
            })();
            console.log("applied fast dial");
        } else {
            window.setTimeout = _setTimeout;
            window.setInterval = _setInterval;
        }
    }

    // Apply on load
    applyFastDialogues();

    // Re-apply aggressively every 100ms to override page's code
    _setInterval(() => {
        if (settings.fastDialogues && window.setTimeout.toString().indexOf('Math.min') === -1) {
            applyFastDialogues();
        }
    }, 100);

    let clickedChips = new Set();
    let processedQuestions = new Set();
    let menuOpen = false;

    function createMenu() {
        const menuButton = document.createElement('div');
        menuButton.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 999999;
            padding: 12px 20px;
            background: #00cc66;
            color: white;
            border-radius: 6px;
            cursor: pointer;
            font-family: monospace;
            font-size: 14px;
            font-weight: bold;
            user-select: none;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        `;
        menuButton.textContent = '⚙ STRUM AUTO';

        const menuPanel = document.createElement('div');
        menuPanel.style.cssText = `
            position: fixed;
            top: 60px;
            right: 20px;
            z-index: 999998;
            padding: 15px;
            background: white;
            border: 2px solid #00cc66;
            border-radius: 8px;
            font-family: monospace;
            font-size: 13px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            display: none;
            min-width: 250px;
        `;

        const toggleOption = (name, label) => {
            const option = document.createElement('div');
            option.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 8px;
                margin: 5px 0;
                border-radius: 4px;
                cursor: pointer;
                transition: background 0.2s;
            `;
            option.addEventListener('mouseenter', () => {
                option.style.background = '#f0f0f0';
            });
            option.addEventListener('mouseleave', () => {
                option.style.background = 'transparent';
            });

            const labelSpan = document.createElement('span');
            labelSpan.textContent = label;
            labelSpan.style.color = '#333';

            const toggle = document.createElement('div');
            toggle.style.cssText = `
                width: 40px;
                height: 20px;
                border-radius: 10px;
                background: ${settings[name] ? '#00cc66' : '#ccc'};
                position: relative;
                transition: background 0.3s;
            `;

            const knob = document.createElement('div');
            knob.style.cssText = `
                width: 16px;
                height: 16px;
                border-radius: 50%;
                background: white;
                position: absolute;
                top: 2px;
                left: ${settings[name] ? '22px' : '2px'};
                transition: left 0.3s;
            `;

            toggle.appendChild(knob);
            option.appendChild(labelSpan);
            option.appendChild(toggle);

            option.addEventListener('click', () => {
                settings[name] = !settings[name];
                toggle.style.background = settings[name] ? '#00cc66' : '#ccc';
                knob.style.left = settings[name] ? '22px' : '2px';

                saveSettings();

                if (name === 'fastDialogues') {
                    applyFastDialogues();
                }

                if (!settings.autoContinue && !settings.highlightAnswer && !settings.autoSelect) {
                    clickedChips.clear();
                }
            });

            return option;
        };

        menuPanel.appendChild(toggleOption('autoContinue', 'Auto Continue'));
        menuPanel.appendChild(toggleOption('highlightAnswer', 'Highlight Answer'));
        menuPanel.appendChild(toggleOption('autoSelect', 'Auto Select'));
        menuPanel.appendChild(toggleOption('autoAnswer', 'Auto Answer'));
        menuPanel.appendChild(toggleOption('skipVideo', 'Skip Video'));
        menuPanel.appendChild(toggleOption('fastDialogues', 'Fast Dialogues'));

        menuButton.addEventListener('click', () => {
            menuOpen = !menuOpen;
            menuPanel.style.display = menuOpen ? 'block' : 'none';
        });

        document.addEventListener('click', (e) => {
            if (!menuButton.contains(e.target) && !menuPanel.contains(e.target)) {
                menuOpen = false;
                menuPanel.style.display = 'none';
            }
        });

        document.body.appendChild(menuButton);
        document.body.appendChild(menuPanel);
        console.log('Auto-clicker initialized');
    }

    function init() {
        createMenu();

        const observer = new MutationObserver(() => {
            if (!settings.highlightAnswer && !settings.autoSelect) return;
            extractQuestion();
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true
        });

        setInterval(() => {
            if (settings.fastDialogues) {
                applyFastDialogues();
            }

            if (settings.autoContinue) {
                const button = document.querySelector('button.task-buttons__button--stacked:not([disabled])');
                if (button) {
                    const buttonText = button.textContent.trim().toLowerCase();
                    if (buttonText !== 'answer') {
                        button.click();
                        setTimeout(() => {
                            window.scrollTo(0, document.body.scrollHeight);
                        }, 200);
                    } else if (buttonText === 'answer' && settings.autoAnswer) {
                        button.click();
                    }
                }
            }

            if (settings.autoContinue) {
                const firstChip = document.querySelector('.v-chips__item.pointer');
                if (firstChip && !clickedChips.has(firstChip)) {
                    clickedChips.add(firstChip);
                    firstChip.click();
                }
            }

            if (settings.skipVideo) {
                const mediaPlayers = document.querySelectorAll('media-player[data-paused]');
                mediaPlayers.forEach(mediaPlayer => {
                    const timeElement = mediaPlayer.querySelector('media-time[data-type="current"]');
                    const currentTime = timeElement ? timeElement.textContent.trim() : '0:00';

                    if (currentTime === '0:00' && !mediaPlayer.hasAttribute('data-skip-attempted')) {
                        mediaPlayer.setAttribute('data-skip-attempted', 'true');

                        const playButton = mediaPlayer.querySelector('media-play-button');
                        if (playButton) {
                            console.log('Attempting to skip video...');
                            playButton.click();

                            let playCheckAttempts = 0;
                            const playCheckInterval = setInterval(() => {
                                playCheckAttempts++;

                                const isPaused = mediaPlayer.hasAttribute('data-paused');
                                const newTime = timeElement ? timeElement.textContent.trim() : '0:00';

                                if (!isPaused || newTime !== '0:00') {
                                    console.log('Video started playing, pausing in 1 second...');
                                    clearInterval(playCheckInterval);

                                    setTimeout(() => {
                                        playButton.click();
                                        mediaPlayer.setAttribute('data-skipped', 'true');
                                        console.log('Video skipped successfully');
                                    }, 1000);
                                }

                                if (playCheckAttempts > 30) {
                                    console.log('Video skip timeout, will retry');
                                    clearInterval(playCheckInterval);
                                    mediaPlayer.removeAttribute('data-skip-attempted');
                                }
                            }, 200);
                        }
                    }
                });
            }
        }, 100);
    }

    async function queryLLM(prompt, questionType = 'single-choice') {
    const systemMessages = {
        'single-choice': 'This is a SINGLE-CHOICE question. Respond with ONLY ONE letter (A, B, C, or D). Example: B',
        'multiple-choice': 'This is a MULTIPLE-CHOICE question. Respond with comma-separated letters. Example: A,C',
        'matrix-matching': 'This is a MATRIX-MATCHING question. Respond with pairs like 1-A,2-B,3-C',
        'text-input': 'This is a TEXT-INPUT question requiring a calculated numeric answer. Provide ONLY the number in the exact format requested (use comma as decimal separator if specified). No units, no extra text. Example: 3,42'
    };

    const userPrompts = {
        'single-choice': 'Respond with ONE letter only',
        'multiple-choice': 'Respond with comma-separated letters',
        'matrix-matching': 'Respond with number-letter pairs',
        'text-input': 'Calculate and respond with ONLY the numeric answer in the exact format requested'
    };

    return new Promise((resolve, reject) => {
        GM_xmlhttpRequest({
            method: "POST",
            url: "https://router.huggingface.co/v1/chat/completions",
            headers: {
                "Authorization": `Bearer ${LLM_API_TOKEN}`,
                "Content-Type": "application/json",
            },
            data: JSON.stringify({
                messages: [
                    {
                        role: "system",
                        content: systemMessages[questionType]
                    },
                    {
                        role: "user",
                        content: prompt + `\n\nQUESTION TYPE: ${questionType.toUpperCase()}\n${userPrompts[questionType]}`
                    }
                ],
                model: "meta-llama/Llama-3.3-70B-Instruct",
                temperature: 0,
                max_tokens: 100
            }),
            onload: function(response) {
                try {
                    const result = JSON.parse(response.responseText);
                    console.log(result);
                    resolve(result);
                } catch (e) {
                    reject(e);
                }
            },
            onerror: reject
        });
    });
}


    function extractAnswer(rawAnswer, questionType) {
    // For text-input questions, return raw answer directly
    if (questionType === 'text-input') {
        return rawAnswer.trim();
    }

    const lines = rawAnswer.split(/[\n,]/);
    const pairs = [];

    for (let line of lines) {
        line = line.trim();

        const pairMatch = line.match(/(\d+)\s*[-.:)]\s*([A-Z])/i);
        if (pairMatch) {
            pairs.push({
                number: pairMatch[1],
                letter: pairMatch[2].toUpperCase()
            });
            continue;
        }

        const reversePairMatch = line.match(/([A-Z])\s*[-.:)]\s*(\d+)/i);
        if (reversePairMatch) {
            pairs.push({
                number: reversePairMatch[2],
                letter: reversePairMatch[1].toUpperCase()
            });
            continue;
        }

        const separateMatch = line.match(/(\d+)\s+([A-Z])/i);
        if (separateMatch) {
            pairs.push({
                number: separateMatch[1],
                letter: separateMatch[2].toUpperCase()
            });
            continue;
        }
    }

    if (pairs.length > 0) {
        return pairs.map(p => `${p.number}-${p.letter}`).join(',');
    }

    const simpleMatch = rawAnswer.match(/\b([A-Z0-9](?:,\s*[A-Z0-9])*)\b/);
    if (simpleMatch) {
        return simpleMatch[1];
    }

    const singleMatch = rawAnswer.match(/\b([A-Z]|[0-9])\b/);
    if (singleMatch) {
        return singleMatch[1];
    }

    return rawAnswer.trim();
}

    function showAnswerPopup(answers) {
        const popup = document.createElement('div');
        popup.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            z-index: 9999999;
            padding: 30px;
            background: white;
            border: 3px solid #00cc66;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
            font-family: monospace;
            font-size: 18px;
            font-weight: bold;
            text-align: center;
            min-width: 200px;
        `;
        popup.innerHTML = `
            <div style="color: #333; margin-bottom: 15px;">CORRECT ANSWER(S):</div>
            <div style="color: #00cc66; font-size: 32px; margin-bottom: 15px;">${answers}</div>
            <button style="padding: 10px 20px; background: #00cc66; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 14px;">OK</button>
        `;

        const closeBtn = popup.querySelector('button');
        closeBtn.addEventListener('click', () => popup.remove());

        document.body.appendChild(popup);

        setTimeout(() => popup.remove(), 10000);
    }

    function highlightAnswers(answers, taskBody) {
        const textInput = taskBody.querySelector('.v-answer-blank__input[type="text"]');

    if (textInput) {
        // Text input question
        const cleanAnswer = answers.trim();

        if (settings.highlightAnswer) {
            textInput.style.background = '#ccffcc';
            textInput.style.border = '3px solid #00cc00';
        }

        if (settings.autoSelect) {
            textInput.value = cleanAnswer;
            textInput.dispatchEvent(new Event('input', { bubbles: true }));
            textInput.dispatchEvent(new Event('change', { bubbles: true }));
        }

        showAnswerPopup(cleanAnswer);
        return;
    }

    // Rest of the existing code for other question types...
    const parts = answers.split(',').map(p => p.trim());
    let highlighted = false;
    const checkboxesToClick = [];

        parts.forEach(part => {
            const pairMatch = part.match(/(\d+)-([A-Z])/);

            if (pairMatch) {
                const rowNum = pairMatch[1];
                const colLetter = pairMatch[2];
                const colIndex = colLetter.charCodeAt(0) - 65;

                const rowWrappers = taskBody.querySelectorAll('.v-answer-blank__row-wrapper');
                rowWrappers.forEach(rowWrapper => {
                    const indexEl = rowWrapper.querySelector('.v-answer-blank__index');
                    if (!indexEl) return;

                    const currentRowNum = indexEl.textContent.trim();
                    if (currentRowNum !== rowNum) return;

                    const cells = rowWrapper.querySelectorAll('.v-answer-blank__cell');
                    if (cells[colIndex]) {
                        const cell = cells[colIndex];

                        if (settings.highlightAnswer) {
                            cell.style.background = '#00ff00';
                            cell.style.border = '3px solid #00cc00';
                            cell.style.borderRadius = '8px';
                        }
                        highlighted = true;

                        if (settings.autoSelect) {
                            const checkbox = cell.querySelector('.v-checkbox__input');
                            if (checkbox && !checkbox.checked) {
                                checkboxesToClick.push(checkbox);
                            }
                        }
                    }
                });
            } else {
                const letter = part.toUpperCase().replace(/[^A-Z0-9]/g, '');

                const inputs = taskBody.querySelectorAll('.v-checkbox__input');
                inputs.forEach(input => {
                    const cell = input.closest('.v-answer-blank__cell');
                    if (cell) {
                        const titleEl = cell.querySelector('.v-answer-blank__cell-title b');
                        if (titleEl && titleEl.textContent.trim() === letter) {
                            if (settings.highlightAnswer) {
                                cell.style.background = '#00ff00';
                                cell.style.border = '3px solid #00cc00';
                                cell.style.borderRadius = '8px';
                            }
                            highlighted = true;

                            if (settings.autoSelect && !input.checked) {
                                checkboxesToClick.push(input);
                            }
                        }
                    }
                });
            }
        });

        if (settings.autoSelect && checkboxesToClick.length > 0) {
            checkboxesToClick.forEach((checkbox, index) => {
                setTimeout(() => {
                    if (!checkbox.checked) {
                        checkbox.click();
                    }
                }, index * 100);
            });
        }

        if (!highlighted) {
            showAnswerPopup(answers);
        }
    }

    async function extractQuestion() {
        const taskBodies = document.querySelectorAll('.task-body');
        if (taskBodies.length === 0) {
            return;
        }

        const taskBody = taskBodies[taskBodies.length - 1];

        const hasOptions = taskBody.querySelector('.task-body__options-list');
        const hasBlank = taskBody.querySelector('.v-answer-blank');

        if (!hasOptions && !hasBlank) {
            return;
        }

        let context = '';
        const dialogueLines = document.querySelectorAll('.v-dialogue__line');
        if (dialogueLines.length > 0) {
            const lastDialogue = dialogueLines[dialogueLines.length - 1];
            const textEl = lastDialogue.querySelector('.v-dialogue-line__text');
            if (textEl) {
                context = textEl.textContent.trim();
            }
        }

        let question = '';
        const questionEl = taskBody.querySelector('.task-body__text');
        if (questionEl) {
            question = questionEl.textContent.trim();
        }

        if (!question && context) {
            question = context;
            context = '';
        }

        if (!question) {
            return;
        }

        const allOptions = [];
        const optionLists = taskBody.querySelectorAll('.task-body__options-list');

        optionLists.forEach((list) => {
            const items = list.querySelectorAll('li.task-body__option');
            items.forEach((item, i) => {
                const text = item.textContent.trim();
                if (text) {
                    const prefix = list.classList.contains('list-numbers') ? `${i + 1}.` :
                                 list.classList.contains('list-letters') ? `${String.fromCharCode(65 + i)}:` :
                                 `${i + 1}.`;
                    allOptions.push(`${prefix} ${text}`);
                }
            });
        });

        const uniqueId = question + '|' + allOptions.length;

        if (processedQuestions.has(uniqueId)) {
            return;
        }

        processedQuestions.add(uniqueId);

        let prompt = '';

        if (context) {
            prompt += `Context: ${context}\n\n`;
        }

        prompt += `Question: ${question}\n\n`;

        if (allOptions.length > 0) {
            prompt += `Options:\n${allOptions.join('\n')}`;
        }
        let questionType = 'single-choice'; // default

if (hasBlank) {
    // Check for text input first
    const textInput = taskBody.querySelector('.v-answer-blank__input[type="text"]');
    if (textInput) {
        questionType = 'text-input';
    } else {
        const firstRow = taskBody.querySelector('.v-answer-blank__row');
        if (firstRow) {
            const cells = firstRow.querySelectorAll('.v-answer-blank__cell');
            const hasIndex = taskBody.querySelector('.v-answer-blank__index');

            if (hasIndex) {
                questionType = 'matrix-matching';
            } else {
                const firstInput = firstRow.querySelector('.v-checkbox__input');
                if (firstInput) {
                    const inputType = firstInput.getAttribute('type');
                    questionType = inputType === 'radio' ? 'single-choice' : 'multiple-choice';
                }
            }
        }
    }
}

        console.log('=== QUESTION ===');
        console.log(question);
        if (allOptions.length > 0) {
            console.log('\n=== OPTIONS ===');
            allOptions.forEach(opt => console.log(opt));
        }
        console.log("Question type:", questionType);
        console.log("Context:", context);
        console.log('\n🤖 Querying LLM...\n');

        try {
            const response = await queryLLM(prompt, questionType);
            const rawAnswer = response.choices[0].message.content.trim();
            const cleanAnswer = extractAnswer(rawAnswer, questionType);

            console.log('✅ LLM RAW:', rawAnswer);
            console.log('✅ LLM ANSWER:', cleanAnswer);
            console.log('================\n');

            highlightAnswers(cleanAnswer, taskBody);

        } catch (error) {
            console.error('❌ LLM Error:', error);
            if (typeof GM_setClipboard !== 'undefined') {
                GM_setClipboard(prompt);
            }
            console.log('📋 Copied to clipboard as fallback');
        }
    }

    if (document.body) {
        init();
    } else {
        window.addEventListener('DOMContentLoaded', init);
    }
})();
