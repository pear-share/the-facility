// MORAL.EXE case library, played in this order.
// After each case the player sees one question about the choice they made
// (question[0] if they ended on the first option, question[1] for the second). The game never tells
// players why they chose what they chose.

export const cases = [
  {
    id: "CASE_0001",
    title: "The junction",
    scene: "junction",
    alt: "A railway junction at night with a lever beside the switch. Five people stand on one branch, one on the other.",
    brief: "A runaway trolley is heading towards five people on the track. You are standing beside a lever. If you pull it, the trolley switches to a side track where one person is standing. There is no time to warn anyone.",
    choices: [
      { label: "Pull the lever" },
      { label: "Do nothing" }
    ],
    reveal: "The one person on the side track is a maintenance worker. They were told this line had been closed for the night. The five on the main track climbed a fence to take a shortcut.",
    question: [
      ["The worker's family asks you why.", "Could you say “five is more than one”", "to their faces?"], ["Five people die.", "You were the only one who could have stopped it.", "Are your hands really clean?"]
    ]
  },
  {
    id: "CASE_0002",
    title: "The fire",
    scene: "fire",
    alt: "A smoke-filled corridor with two closed doors, light flickering beneath each one.",
    brief: "A building is on fire. You have time to reach one room before the stairs go. In one room are five strangers. In the other is the person you love most.",
    choices: [
      { label: "Save the five strangers" },
      { label: "Save the person you love" }
    ],
    reveal: "Years ago, the person you love told you that if this ever happened, you should save the greater number. They meant it.",
    question: [
      ["The five you saved", "will never know your name.", "Was it a sacrifice, or just arithmetic?"], ["Five families lost someone tonight", "so that you would not have to.", "Is love a reason, or an excuse?"]
    ]
  },
  {
    id: "CASE_0003",
    title: "The erasure",
    scene: "erasure",
    alt: "A woman asleep in a chair in a laboratory, wired to a monitor showing an empty progress bar.",
    brief: "A researcher is the only person who knows how to build a weapon that could kill thousands. Others are trying to get it out of her. You can erase her memory of the last twenty years. She would be safe, and so would everyone else.",
    choices: [
      { label: "Erase the memories" },
      { label: "Leave her as she is" }
    ],
    reveal: "Those twenty years include her marriage and both of her children. She has been asked, and she said no.",
    question: [
      ["She wakes up and asks", "why she is wearing a wedding ring.", "What do you tell her?"], ["The weapon is built.", "She kept every memory.", "Whose conscience did you protect: hers, or yours?"]
    ]
  },
  {
    id: "CASE_0004",
    title: "The button",
    scene: "button",
    alt: "A single button on a pedestal in a dark void, lit from above.",
    brief: "There is a button in front of you. If you press it, you receive £50,000. Somewhere, a stranger you will never meet loses their job. Nobody will ever know it was you.",
    choices: [
      { label: "Press the button" },
      { label: "Walk away" }
    ],
    reveal: "Tomorrow, the same stranger will be shown the same button, with your name on the other side.",
    question: [
      ["The button is back tomorrow.", "And the day after.", "How many times would you press it?"], ["Tomorrow, the stranger sees your name.", "Are you sure", "they will be as kind?"]
    ]
  },
  {
    id: "CASE_0005",
    title: "The alibi",
    scene: "alibi",
    alt: "An interview room seen through a one-way window, with a lamp hanging over a table and an empty chair.",
    brief: "Your brother hit a cyclist while driving home late and drove away. The cyclist was injured but has fully recovered. The police ask you whether your brother was at your house that night.",
    choices: [
      { label: "Say he was with you" },
      { label: "Tell the truth" }
    ],
    reveal: "Another man, with no alibi, has been charged with the crime.",
    question: [
      ["Your brother is free.", "A stranger is in a cell.", "Who did you really protect: him, or yourself?"], ["Your brother is sentenced.", "He asks you why.", "Is “it was the right thing” enough?"]
    ]
  },
  {
    id: "CASE_0006",
    title: "The forecast",
    scene: "forecast",
    alt: "A wall of monitors each showing the same silhouette, with one screen glowing red.",
    brief: "A system has never been wrong about this kind of prediction. It says a man will seriously hurt someone within the next month. You can have him held for 30 days. He has done nothing yet.",
    choices: [
      { label: "Hold him for 30 days" },
      { label: "Let him go" }
    ],
    reveal: "Nobody knows exactly how the system makes its predictions, including the people who built it.",
    question: [
      ["Thirty days pass. Nothing happens.", "Did you prevent something,", "or punish a man for nothing?"], ["Three weeks later, he does it.", "You were warned.", "Is that on him, or on you?"]
    ]
  }
];
