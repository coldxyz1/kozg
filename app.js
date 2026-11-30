(function () {
  "use strict";

  const data = window.STUDY_DATA;
  const lessons = data.lessons;
  const lessonById = new Map(lessons.map(function (lesson) { return [lesson.id, lesson]; }));
  const storageKey = "kozg-zh2-progress-v1";
  const $ = function (id) { return document.getElementById(id); };
  let storageAvailable = true;
  let storageWarning = "";
  let toastTimer;

  function defaultState() {
    return {
      doneLessons: [],
      knownCards: [],
      reviewCards: [],
      quiz: { answered: 0, correct: 0, wrongIds: [] },
      practice: { solved: 0, correct: 0 }
    };
  }

  function stringList(value) {
    return Array.isArray(value) ? value.filter(function (item) { return typeof item === "string"; }) : [];
  }

  function savedCount(value) {
    const count = Number(value);
    return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  }

  function loadState() {
    let saved;
    try {
      saved = window.localStorage.getItem(storageKey);
    } catch (error) {
      storageAvailable = false;
      storageWarning = "A böngésző helyi tárhelye nem érhető el; a haladás nem maradhat meg az oldal bezárása után.";
      return defaultState();
    }
    if (!saved) return defaultState();

    let parsed;
    try {
      parsed = JSON.parse(saved);
    } catch (error) {
      storageAvailable = false;
      storageWarning = "A korábban mentett ZH2-haladás nem volt olvasható, ezért üres haladással indul az oldal.";
      return defaultState();
    }
    if (!parsed || typeof parsed !== "object") return defaultState();
    return {
      doneLessons: stringList(parsed.doneLessons),
      knownCards: stringList(parsed.knownCards),
      reviewCards: stringList(parsed.reviewCards),
      quiz: {
        answered: savedCount(parsed.quiz && parsed.quiz.answered),
        correct: savedCount(parsed.quiz && parsed.quiz.correct),
        wrongIds: stringList(parsed.quiz && parsed.quiz.wrongIds)
      },
      practice: {
        solved: savedCount(parsed.practice && parsed.practice.solved),
        correct: savedCount(parsed.practice && parsed.practice.correct)
      }
    };
  }

  const state = loadState();

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.dataset.theme = isDark ? "dark" : "light";
    $("themeToggle").setAttribute("aria-pressed", String(isDark));
    $("themeToggle").setAttribute("aria-label", isDark ? "Váltás világos módra" : "Váltás sötét módra");
    $("themeToggleIcon").textContent = isDark ? "☀" : "☾";
    $("themeToggleLabel").textContent = isDark ? "Világos mód" : "Sötét mód";
  }

  let savedTheme = "dark";
  try {
    const themePreference = window.localStorage.getItem("kozg-zh2-theme-v1");
    if (themePreference === "light" || themePreference === "dark") savedTheme = themePreference;
  } catch (error) {
    savedTheme = "dark";
  }
  applyTheme(savedTheme);
  $("themeToggle").addEventListener("click", function () {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    try {
      window.localStorage.setItem("kozg-zh2-theme-v1", nextTheme);
    } catch (error) {
      announce("A témabeállítás csak ezen az oldalletöltésen marad meg.");
    }
  });

  function announce(message) {
    const liveMessage = $("liveMessage");
    liveMessage.textContent = message;
    liveMessage.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { liveMessage.classList.remove("show"); }, 3000);
  }

  function saveState() {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
      storageAvailable = true;
    } catch (error) {
      storageAvailable = false;
      announce("A böngésző nem engedte a mentést. Az aktuális haladás csak ezen az oldalletöltésen marad meg.");
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function updateProgress() {
    const completed = lessons.filter(function (lesson) { return state.doneLessons.indexOf(lesson.id) !== -1; }).length;
    const percent = Math.round(completed / lessons.length * 100);
    $("progressSummary").textContent = completed === 0 ? "Kezdj bele a tanulásba" : completed === lessons.length ? "Mind az öt lecke kész" : completed + " / " + lessons.length + " lecke kész";
    $("progressDetail").textContent = storageAvailable ? "Az előrehaladás ezen az eszközön mentődik." : "A helyi mentés jelenleg nem érhető el.";
    $("overallProgress").style.width = percent + "%";
    $("progressPercent").textContent = percent + "% lecke kész";
    $("cardStat").textContent = String(state.knownCards.length);
    $("quizStat").textContent = String(state.quiz.answered);
    $("practiceScore").textContent = state.practice.solved + " megoldva · " + state.practice.correct + " helyes";
    updateWrongButton();
  }

  function showScreen(name, scroll) {
    document.querySelectorAll(".screen").forEach(function (screen) {
      const isActive = screen.id === "screen-" + name;
      screen.hidden = !isActive;
      screen.classList.toggle("active", isActive);
    });
    document.querySelectorAll(".nav-link").forEach(function (button) {
      const isActive = button.dataset.screen === name;
      button.classList.toggle("active", isActive);
      if (isActive) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    if (name === "cards" && !deckQueue.length) resetDeck();
    if (scroll) $("screen-" + name).scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.querySelectorAll("[data-screen]").forEach(function (button) {
    button.addEventListener("click", function () { showScreen(button.dataset.screen, true); });
  });

  let selectedLesson = lessons[0].id;

  function renderLessonList() {
    const query = $("lessonSearch").value.trim().toLocaleLowerCase("hu");
    const list = $("lessonList");
    list.replaceChildren();
    const filtered = lessons.filter(function (lesson) {
      const text = [lesson.title, lesson.lead, lesson.takeaway].concat(lesson.sections.map(function (section) {
        return section.title + " " + section.text + " " + section.bullets.join(" ");
      })).join(" ").toLocaleLowerCase("hu");
      return text.indexOf(query) !== -1;
    });

    if (filtered.length === 0) {
      list.appendChild(element("p", "no-results", "Nincs találat a leckékben."));
      return;
    }

    const selectionChanged = !filtered.some(function (lesson) { return lesson.id === selectedLesson; });
    if (selectionChanged) selectedLesson = filtered[0].id;

    filtered.forEach(function (lesson) {
      const button = element("button", "lesson-select" + (lesson.id === selectedLesson ? " active" : ""));
      button.type = "button";
      button.setAttribute("aria-pressed", lesson.id === selectedLesson ? "true" : "false");
      button.appendChild(element("span", "lesson-num", lesson.number));
      button.appendChild(element("span", "lesson-name", lesson.shortTitle));
      if (state.doneLessons.indexOf(lesson.id) !== -1) button.appendChild(element("span", "lesson-done", "✓"));
      button.addEventListener("click", function () {
        selectedLesson = lesson.id;
        renderLessonList();
        renderLesson();
      });
      list.appendChild(button);
    });
    if (selectionChanged) renderLesson();
  }

  function renderLesson() {
    const lesson = lessonById.get(selectedLesson) || lessons[0];
    const article = $("lessonContent");
    article.replaceChildren();
    article.appendChild(element("p", "lesson-kicker", "ZH2 · " + lesson.number + ". LECKE"));
    article.appendChild(element("h2", "", lesson.title));
    article.appendChild(element("p", "lesson-lead", lesson.lead));

    const toolbar = element("div", "lesson-toolbar");
    toolbar.appendChild(element("span", "", "Saját megfogalmazású, tömör tanulási kivonat"));
    const done = state.doneLessons.indexOf(lesson.id) !== -1;
    const mark = element("button", "button " + (done ? "button-green" : "button-outline"), done ? "✓ Lecke kész" : "Megtanultam ezt a leckét");
    mark.type = "button";
    mark.setAttribute("aria-pressed", done ? "true" : "false");
    mark.addEventListener("click", function () {
      const index = state.doneLessons.indexOf(lesson.id);
      if (index === -1) state.doneLessons.push(lesson.id);
      else state.doneLessons.splice(index, 1);
      saveState();
      updateProgress();
      renderLessonList();
      renderLesson();
    });
    toolbar.appendChild(mark);
    article.appendChild(toolbar);

    lesson.sections.forEach(function (sectionData) {
      const section = element("section", "lesson-section");
      section.appendChild(element("h3", "", sectionData.title));
      section.appendChild(element("p", "", sectionData.text));
      if (sectionData.bullets && sectionData.bullets.length) {
        const list = element("ul");
        sectionData.bullets.forEach(function (bullet) { list.appendChild(element("li", "", bullet)); });
        section.appendChild(list);
      }
      article.appendChild(section);
    });

    const takeaway = element("div", "key-takeaway");
    takeaway.appendChild(element("strong", "", "Vizsgacsapda"));
    takeaway.appendChild(element("span", "", lesson.takeaway));
    article.appendChild(takeaway);
  }

  $("lessonSearch").addEventListener("input", renderLessonList);

  function addLessonOptions(select, allLabel) {
    select.replaceChildren();
    const allOption = element("option", "", allLabel);
    allOption.value = "all";
    select.appendChild(allOption);
    lessons.forEach(function (lesson) {
      const option = element("option", "", lesson.number + " · " + lesson.shortTitle);
      option.value = lesson.id;
      select.appendChild(option);
    });
  }

  addLessonOptions($("cardLesson"), "Minden ZH2-lecke");
  addLessonOptions($("quizLesson"), "Minden ZH2-lecke");

  let deckQueue = [];
  let currentCard = null;

  function selectedCards() {
    const lessonId = $("cardLesson").value;
    return data.cards.filter(function (card) { return lessonId === "all" || card.lesson === lessonId; });
  }

  function resetDeck() {
    const cards = selectedCards();
    const due = cards.filter(function (card) { return state.reviewCards.indexOf(card.id) !== -1; });
    const dueIds = due.map(function (card) { return card.id; });
    const newCards = cards.filter(function (card) {
      return state.knownCards.indexOf(card.id) === -1 && dueIds.indexOf(card.id) === -1;
    });
    deckQueue = due.concat(newCards);
    if (!deckQueue.length) deckQueue = cards.slice();
    currentCard = deckQueue[0] || null;
    renderCard();
  }

  function renderCard() {
    const counter = $("cardCounter");
    $("cardBack").hidden = true;
    $("cardSideLabel").textContent = "KÉRDÉS";
    $("flipCard").hidden = false;
    $("flipCard").textContent = "Mutasd a választ ↗";
    $("repeatCard").hidden = false;
    $("knownCard").textContent = "Tudtam, jöhet a következő →";

    if (!currentCard) {
      counter.textContent = "Kör vége";
      $("cardSideLabel").textContent = "SZÉP MUNKA";
      $("cardFront").textContent = "A kártyakör végére értél.";
      $("cardBack").textContent = "A nehéznek jelölt lapok a következő körben ismét előkerülnek.";
      $("flipCard").hidden = true;
      $("repeatCard").hidden = true;
      $("knownCard").textContent = "Új kártyakör";
      return;
    }

    counter.textContent = deckQueue.length + " kártya van hátra";
    $("cardFront").textContent = currentCard.front;
    $("cardBack").textContent = currentCard.back;
  }

  $("cardLesson").addEventListener("change", resetDeck);
  $("flipCard").addEventListener("click", function () {
    const back = $("cardBack");
    back.hidden = !back.hidden;
    $("cardSideLabel").textContent = back.hidden ? "KÉRDÉS" : "MAGYARÁZAT";
    $("flipCard").textContent = back.hidden ? "Mutasd a választ ↗" : "Válasz elrejtése ↑";
  });
  $("knownCard").addEventListener("click", function () {
    if (!currentCard) {
      resetDeck();
      return;
    }
    if (state.knownCards.indexOf(currentCard.id) === -1) state.knownCards.push(currentCard.id);
    state.reviewCards = state.reviewCards.filter(function (id) { return id !== currentCard.id; });
    deckQueue.shift();
    currentCard = deckQueue[0] || null;
    saveState();
    updateProgress();
    renderCard();
  });
  $("repeatCard").addEventListener("click", function () {
    if (!currentCard) return;
    if (state.reviewCards.indexOf(currentCard.id) === -1) state.reviewCards.push(currentCard.id);
    deckQueue.shift();
    if (deckQueue.length) deckQueue.push(currentCard);
    currentCard = deckQueue[0] || null;
    saveState();
    updateProgress();
    renderCard();
  });

  let quizQuestions = [];
  let quizIndex = 0;
  let quizRunCorrect = 0;
  let quizRunWrong = 0;

  function updateWrongButton() {
    const button = $("retryWrong");
    if (button) button.hidden = state.quiz.wrongIds.length === 0;
  }

  function startQuiz(onlyWrong) {
    const lessonId = $("quizLesson").value;
    let pool = data.questions.filter(function (question) {
      const lessonMatches = lessonId === "all" || question.lesson === lessonId;
      const wrongMatches = !onlyWrong || state.quiz.wrongIds.indexOf(question.id) !== -1;
      return lessonMatches && wrongMatches;
    });
    if (!pool.length) {
      announce(onlyWrong ? "Nincs ismétlendő hibás válasz ebben a témakörben." : "Ehhez a témakörhöz még nincs kérdés.");
      return;
    }
    quizQuestions = pool.slice().sort(function () { return Math.random() - 0.5; });
    quizIndex = 0;
    quizRunCorrect = 0;
    quizRunWrong = 0;
    $("quizStart").hidden = true;
    $("quizSummary").hidden = true;
    $("quizRun").hidden = false;
    renderQuestion();
  }

  function renderQuestion() {
    const question = quizQuestions[quizIndex];
    $("quizCounter").textContent = (quizIndex + 1) + " / " + quizQuestions.length;
    $("questionText").textContent = question.prompt;
    const options = $("questionOptions");
    options.replaceChildren();
    question.choices.forEach(function (choice, index) {
      const label = element("label", "answer-option");
      const input = element("input");
      input.type = "radio";
      input.name = "quiz-answer";
      input.value = String(index);
      const text = element("span", "", choice);
      label.appendChild(input);
      label.appendChild(text);
      options.appendChild(label);
    });
    $("quizFeedback").hidden = true;
    $("quizFeedback").replaceChildren();
    $("checkAnswer").hidden = false;
    $("nextQuestion").hidden = true;
  }

  function checkAnswer() {
    const selected = document.querySelector('input[name="quiz-answer"]:checked');
    if (!selected) {
      announce("Válassz egy lehetőséget az ellenőrzés előtt.");
      return;
    }
    const question = quizQuestions[quizIndex];
    const chosen = Number(selected.value);
    const correct = chosen === question.answer;
    state.quiz.answered += 1;
    if (correct) {
      state.quiz.correct += 1;
      quizRunCorrect += 1;
      state.quiz.wrongIds = state.quiz.wrongIds.filter(function (id) { return id !== question.id; });
    } else {
      quizRunWrong += 1;
      if (state.quiz.wrongIds.indexOf(question.id) === -1) state.quiz.wrongIds.push(question.id);
    }
    saveState();
    updateProgress();

    document.querySelectorAll('input[name="quiz-answer"]').forEach(function (input) { input.disabled = true; });
    const feedback = $("quizFeedback");
    feedback.className = "feedback " + (correct ? "correct" : "incorrect");
    feedback.replaceChildren();
    feedback.appendChild(element("strong", "", correct ? "Helyes válasz" : "Ez most nem talált."));
    const detail = correct ? question.explain : question.explain + " Helyes válasz: " + question.choices[question.answer];
    feedback.appendChild(element("span", "", detail));
    feedback.hidden = false;
    $("checkAnswer").hidden = true;
    $("nextQuestion").hidden = false;
    $("nextQuestion").textContent = quizIndex === quizQuestions.length - 1 ? "Eredmény megtekintése →" : "Következő kérdés →";
  }

  function finishQuiz() {
    $("quizRun").hidden = true;
    $("quizSummary").hidden = false;
    $("quizCounter").textContent = "Lezárva";
    const summary = $("quizSummary");
    summary.replaceChildren();
    summary.appendChild(element("h3", "", quizRunCorrect + " / " + quizQuestions.length + " helyes"));
    summary.appendChild(element("p", "", "Ebben a körben " + quizRunCorrect + " választ találtál el, " + quizRunWrong + " kérdést érdemes újra átnézni."));
    const again = element("button", "button button-green", "Új teszt indítása");
    again.type = "button";
    again.addEventListener("click", function () { startQuiz(false); });
    summary.appendChild(again);
    if (state.quiz.wrongIds.length) {
      const retry = element("button", "button button-outline", "Hibás válaszaim ismétlése");
      retry.type = "button";
      retry.addEventListener("click", function () { startQuiz(true); });
      summary.appendChild(retry);
    }
  }

  $("startQuiz").addEventListener("click", function () { startQuiz(false); });
  $("retryWrong").addEventListener("click", function () { startQuiz(true); });
  $("checkAnswer").addEventListener("click", checkAnswer);
  $("nextQuestion").addEventListener("click", function () {
    if (quizIndex + 1 < quizQuestions.length) {
      quizIndex += 1;
      renderQuestion();
    } else finishQuiz();
  });

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function number(value) {
    return new Intl.NumberFormat("hu-HU", { maximumFractionDigits: 2 }).format(value);
  }

  function makeProblem() {
    const kind = randomInt(0, 6);
    if (kind === 0) {
      const c = randomInt(400, 800);
      const i = randomInt(100, 300);
      const g = randomInt(150, 400);
      const x = randomInt(100, 240);
      const im = randomInt(90, 220);
      return { topic: "GDP · kiadási azonosság", prompt: "Számítsd ki a GDP-t! C = " + c + ", I = " + i + ", G = " + g + ", export = " + x + ", import = " + im + " (milliárd egység).", unit: "milliárd egység", answer: c + i + g + x - im, explanation: "GDP = C + I + G + NX, ahol NX = export − import. Vagyis " + c + " + " + i + " + " + g + " + (" + x + " − " + im + ") = " + number(c + i + g + x - im) + "." };
    }
    if (kind === 1) {
      const employed = randomInt(500, 1400);
      const unemployed = randomInt(35, 160);
      const answer = unemployed / (employed + unemployed) * 100;
      return { topic: "Munkaerőpiac · munkanélküliségi ráta", prompt: employed + " foglalkoztatott és " + unemployed + " munkanélküli van. Mennyi a munkanélküliségi ráta? Kerekíts két tizedesre.", unit: "%", answer: Math.round(answer * 100) / 100, explanation: "Aktív népesség = " + employed + " + " + unemployed + " = " + (employed + unemployed) + ". A ráta = " + unemployed + " / " + (employed + unemployed) + " × 100 = " + number(answer) + "%." };
    }
    if (kind === 2) {
      const previous = randomInt(100, 160);
      const current = previous + randomInt(3, 14);
      const answer = (current - previous) / previous * 100;
      return { topic: "Árszínvonal · infláció", prompt: "A fogyasztói árindex az előző időszakban " + previous + ", most " + current + ". Mekkora az inflációs ráta? Kerekíts két tizedesre.", unit: "%", answer: Math.round(answer * 100) / 100, explanation: "π = (CPIₜ − CPIₜ₋₁) / CPIₜ₋₁ × 100 = (" + current + " − " + previous + ") / " + previous + " × 100 = " + number(answer) + "%." };
    }
    if (kind === 3) {
      const real = randomInt(7, 16) * 100;
      const deflator = randomInt(103, 118);
      const nominal = real * deflator / 100;
      return { topic: "GDP · deflátor", prompt: "A nominális GDP " + number(nominal) + ", a reál GDP " + real + ". Számítsd ki a GDP-deflátort 100-as bázisú indexként.", unit: "indexpont", answer: deflator, explanation: "Deflátor-index = nominális GDP / reál GDP × 100 = " + number(nominal) + " / " + real + " × 100 = " + deflator + "." };
    }
    if (kind === 4) {
      const nominal = randomInt(10, 30) * 100;
      const deflator = randomInt(105, 125);
      const real = Math.round(nominal / deflator * 100 * 100) / 100;
      return { topic: "GDP · reálérték", prompt: "A nominális GDP " + nominal + ", a GDP-deflátor 100-as bázisú indexe " + deflator + ". Mennyi a reál GDP? Kerekíts két tizedesre.", unit: "egység", answer: real, explanation: "Reál GDP = nominális GDP / (deflátor / 100) = " + nominal + " / " + deflator + " × 100 = " + number(real) + "." };
    }
    if (kind === 5) {
      const c = [0.6, 0.7, 0.75, 0.8][randomInt(0, 3)];
      const increase = randomInt(2, 10) * 10;
      const multiplier = 1 / (1 - c);
      const answer = increase * multiplier;
      return { topic: "Kereslet · kiadási multiplikátor", prompt: "A fogyasztási határhajlandóság c = " + number(c) + ". Az autonóm kiadás " + increase + " egységgel nő. Mennyivel változik az egyensúlyi jövedelem az egyszerű modellben?", unit: "egység", answer: answer, explanation: "m = 1 / (1 − c) = 1 / (1 − " + number(c) + ") = " + number(multiplier) + ". Ezért ΔY = m × ΔA = " + number(multiplier) + " × " + increase + " = " + number(answer) + "." };
    }
    const nominalRate = randomInt(5, 14);
    const inflation = randomInt(2, 8);
    return { topic: "Monetáris politika · reálkamat", prompt: "A nominális kamatláb " + nominalRate + "%, az infláció " + inflation + "%. Számítsd ki a közelítő reálkamatlábat.", unit: "%", answer: nominalRate - inflation, explanation: "A közelítő összefüggés r ≈ i − π. Ezért " + nominalRate + "% − " + inflation + "% ≈ " + (nominalRate - inflation) + "%." };
  }

  let problem = null;

  function renderProblem() {
    problem = makeProblem();
    $("problemTopic").textContent = problem.topic.toLocaleUpperCase("hu");
    $("problemPrompt").textContent = problem.prompt;
    $("answerUnit").textContent = problem.unit ? "· " + problem.unit : "";
    $("practiceAnswer").value = "";
    $("practiceFeedback").hidden = true;
    $("practiceFeedback").replaceChildren();
    $("nextProblem").hidden = true;
    $("practiceForm").querySelector("button[type=submit]").hidden = false;
    $("practiceAnswer").disabled = false;
  }

  $("practiceForm").addEventListener("submit", function (event) {
    event.preventDefault();
    const input = $("practiceAnswer");
    if (input.value.trim() === "") {
      announce("Add meg a számítás eredményét.");
      return;
    }
    const answer = Number(input.value.replace(",", "."));
    if (!Number.isFinite(answer)) {
      announce("Érvényes számot adj meg.");
      return;
    }
    const tolerance = Math.max(0.01, Math.abs(problem.answer) * 0.005);
    const correct = Math.abs(answer - problem.answer) <= tolerance;
    state.practice.solved += 1;
    if (correct) state.practice.correct += 1;
    saveState();
    updateProgress();
    input.disabled = true;
    $("practiceForm").querySelector("button[type=submit]").hidden = true;
    const feedback = $("practiceFeedback");
    feedback.className = "feedback " + (correct ? "correct" : "incorrect");
    feedback.replaceChildren();
    feedback.appendChild(element("strong", "", correct ? "Jó számítás!" : "Nézd meg a levezetést."));
    feedback.appendChild(element("span", "", problem.explanation + (correct ? "" : " A helyes eredmény: " + number(problem.answer) + " " + problem.unit + ".")));
    feedback.hidden = false;
    $("nextProblem").hidden = false;
  });
  $("nextProblem").addEventListener("click", renderProblem);

  function renderReference() {
    const query = $("referenceSearch").value.trim().toLocaleLowerCase("hu");
    const glossary = $("glossaryList");
    const formulas = $("formulaList");
    glossary.replaceChildren();
    formulas.replaceChildren();

    const terms = data.glossary.filter(function (item) {
      return item[0].toLocaleLowerCase("hu").indexOf(query) !== -1 || item[1].toLocaleLowerCase("hu").indexOf(query) !== -1;
    });
    if (!terms.length) glossary.appendChild(element("p", "empty-search", "Nincs találat a fogalmak között."));
    terms.forEach(function (item) {
      const entry = element("dl", "glossary-item");
      entry.appendChild(element("dt", "", item[0]));
      entry.appendChild(element("dd", "", item[1]));
      glossary.appendChild(entry);
    });

    const matchingFormulas = data.formulas.filter(function (item) {
      return item[0].toLocaleLowerCase("hu").indexOf(query) !== -1 || item[1].toLocaleLowerCase("hu").indexOf(query) !== -1 || item[2].toLocaleLowerCase("hu").indexOf(query) !== -1;
    });
    if (!matchingFormulas.length) formulas.appendChild(element("p", "empty-search", "Nincs találat a képletek között."));
    matchingFormulas.forEach(function (item) {
      const entry = element("div", "formula-item");
      entry.appendChild(element("strong", "formula-expression", item[1]));
      entry.appendChild(element("p", "", item[0] + " · " + item[2]));
      formulas.appendChild(entry);
    });
  }

  $("referenceSearch").addEventListener("input", renderReference);
  $("resetProgress").addEventListener("click", function () {
    if (!window.confirm("Törlöd az ezen az eszközön mentett ZH2-haladást?")) return;
    const fresh = defaultState();
    state.doneLessons = fresh.doneLessons;
    state.knownCards = fresh.knownCards;
    state.reviewCards = fresh.reviewCards;
    state.quiz = fresh.quiz;
    state.practice = fresh.practice;
    saveState();
    updateProgress();
    renderLessonList();
    renderLesson();
    resetDeck();
    announce("A ZH2-haladás törölve.");
  });

  renderLessonList();
  renderLesson();
  resetDeck();
  renderProblem();
  renderReference();
  updateProgress();
  if (storageWarning) announce(storageWarning);
})();
