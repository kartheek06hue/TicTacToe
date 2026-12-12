const lines = {
    start: ["Let's see what you've got!", "Prepared to lose?", "Good luck, human!"],
    move: ["Bold choice...", "Interesting strategy.", "I saw that coming.", "Is that your best move?"],
    block: ["Nice try!", "Not on my watch!", "Blocked!"],
    win: ["Calculated victory!", "Human error detected.", "Better luck next time!"],
    lose: ["Impossible... A glitch in my matrix!", "You got lucky!", "Rematch immediately!"],
    tie: ["A tie? Impressive defense.", "Equally matched... for now.", "Neither of us wins!"],
    hint: ["Need a hint? Fine, take a look!"]
};

export function createBotDialogue(element) {
    let visible = false;

    function setVisible(enabled) {
        visible = enabled;
        element.style.display = enabled ? 'block' : 'none';
    }

    function speak(category) {
        if (!visible) return;
        const choices = lines[category];
        const index = choices.length === 1 ? 0 : Math.floor(Math.random() * choices.length);
        element.textContent = `"${choices[index]}"`;
    }

    return {setVisible, speak};
}
