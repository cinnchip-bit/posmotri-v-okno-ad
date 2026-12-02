/* API — интерфейс обмена данными между программами; endpoint — адрес запроса. */
const preloaderWaitingTime = 1200;
const cardsOnPage = 5;
const BASE_URL = 'https://v-content.ffapi.ru';
const endpoint = `${BASE_URL}/api/videos?pagination[pageSize]=${cardsOnPage}&`;

/* DOM — дерево элементов страницы; querySelector находит первый элемент по CSS-селектору. */
const cardsList = document.querySelector('.content__list');
const cardsContainer = document.querySelector('.content__list-container');
const videoContainer = document.querySelector('.result__video-container');
const videoElement = document.querySelector('.result__video');
const form = document.querySelector('form');

/* template — заготовки HTML, которые копируются при загрузке. */
const cardTmp = document.querySelector('.cards-list-item-template');
const preloaderTmp = document.querySelector('.preloader-template');
const videoNotFoundTmp = document.querySelector('.error-template');
const moreButtonTmp = document.querySelector('.more-button-template');

// Данные загруженных карточек для переключения видео.
let cardsOnPageState = [];

// Первая загрузка.

showPreloader(preloaderTmp, videoContainer);
showPreloader(preloaderTmp, cardsContainer);
mainMechanics(endpoint);

// Поиск по городу и времени суток.
form.onsubmit = (e) => {
  e.preventDefault(); // Отменяем обычную отправку формы с переходом/перезагрузкой.

  cardsList.textContent = '';
  const buttonInDOM = cardsContainer.querySelector('.more-button');
  if (buttonInDOM) {
    buttonInDOM.remove();
  }

  [...videoContainer.children].forEach((el) => {
    el.className === 'error' && el.remove();
  });

  showPreloader(preloaderTmp, videoContainer);
  showPreloader(preloaderTmp, cardsContainer);

  const formData = serializeFormData(form);
  const requestUrl = generateFilterRequest(
    endpoint,
    formData.city,
    formData.timeArray
  );

  mainMechanics(requestUrl);
};

// Загружает данные, выводит карточки и первое видео.

// async — асинхронная функция; await ждёт результат операции, не блокируя всю страницу.
async function mainMechanics(endpoint) {
  try {
    // fetch отправляет запрос на сервер; json() превращает ответ JSON в данные JS.
    const data = await (await fetch(endpoint)).json();
    cardsOnPageState = data.results;

    // Если результатов нет, throw передаёт ошибку в catch.
    if (!data?.results?.[0]) {
      throw new Error('not-found');
    }

    appendCards({
      baseUrl: BASE_URL,
      dataArray: data.results,
      cardTmp,
      container: cardsList,
    });

    setVideo({
      baseUrl: BASE_URL,
      video: videoElement,
      videoUrl: data.results[0].video.url,
      posterUrl: data.results[0].poster.url,
    });
    document
      .querySelectorAll('.content__card-link')[0]
      .classList.add('content__card-link_current');
    await waitForReadyVideo(videoElement);
    await delay(preloaderWaitingTime);
    removePreloader(videoContainer, '.preloader');
    removePreloader(cardsContainer, '.preloader');

    cardsContainer.classList.add('custom-scrollbar'); // classList управляет CSS-классами. Это оформление прокрутки.

    chooseCurrentVideo({
      baseUrl: BASE_URL,
      videoData: cardsOnPageState,
      cardLinksSelector: '.content__card-link',
      currentLinkClassName: 'content__card-link_current',
      mainVideo: videoElement,
    });

    showMoreCards({
      dataArray: data,
      buttonTemplate: moreButtonTmp,
      cardsList,
      buttonSelector: '.more-button',
      initialEndpoint: endpoint,
      baseUrl: BASE_URL,
      cardTmp,
    });
  } catch (err) {
    // try/catch — обработка ошибок: вместо сбоя показываем сообщение.
    if (err.message === 'not-found') {
      showError(videoContainer, videoNotFoundTmp, 'Нет подходящих видео =(');
    } else {
      showError(videoContainer, videoNotFoundTmp, 'Ошибка получения данных :(');
    }
    console.error(err);
    removePreloader(videoContainer, '.preloader');
    removePreloader(cardsContainer, '.preloader');
  }
}

/* Вспомогательные функции */

// Promise — объект будущего результата операции; setTimeout запускает действие после задержки.
function delay(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Ожидание готовности видео к воспроизведению.
function waitForReadyVideo(video) {
  return new Promise((resolve) => {
    video.oncanplaythrough = resolve;
  });
}

// Добавление и удаление индикатора загрузки.
function showPreloader(tmp, parent) {
  const node = tmp.content.cloneNode(true); // Копируем содержимое шаблона вместе с дочерними узлами.
  parent.append(node); // Добавляем копию в конец родителя.
}

function removePreloader(parent, preloaderSelector) {
  const preloader = parent.querySelector(preloaderSelector);
  if (preloader) {
    preloader.remove();
  }
}

// Заполняет шаблон карточки данными API.
function appendCards({ baseUrl, dataArray, cardTmp, container }) {
  // forEach проходит по всем данным; textContent задаёт текст, setAttribute — атрибут.
  dataArray.forEach((el) => {
    const node = cardTmp.content.cloneNode(true);
    node.querySelector('a').setAttribute('id', el.id);
    node.querySelector('.content__video-card-title').textContent = el.city;
    node.querySelector('.content__video-card-description').textContent =
      el.description;
    node
      .querySelector('.content__video-card-thumbnail')
      .setAttribute('src', `${baseUrl}${el.thumbnail.url}`);
    node
      .querySelector('.content__video-card-thumbnail')
      .setAttribute('alt', el.description);
    container.append(node);
  });
}

// src — адрес видео, poster — картинка до воспроизведения.
function setVideo({ baseUrl, video, videoUrl, posterUrl }) {
  video.setAttribute('src', `${baseUrl}${videoUrl}`);
  video.setAttribute('poster', `${baseUrl}${posterUrl}`);
}

// Собирает значения формы поиска.
function serializeFormData(form) {
  const city = form.querySelector('input[name="city"]');
  const checkboxes = form.querySelectorAll('input[name="time"]'); // Находим все подходящие поля.
  // reduce собирает новый массив выбранных значений; checked — отмечен ли input.
  const checkedValuesArray = [...checkboxes].reduce((acc, item) => {
    item.checked && acc.push(item.value);
    return acc;
  }, []);

  return {
    city: city.value,
    timeArray: checkedValuesArray,
  };
}

// Формирует URL запроса с фильтрами.
function generateFilterRequest(endpoint, city, timeArray) {
  if (city) {
    endpoint += `filters[city][$containsi]=${city}&`;
  }
  if (timeArray) {
    timeArray.forEach((timeslot) => {
      endpoint += `filters[time_of_day][$eqi]=${timeslot}&`;
    });
  }

  return endpoint;
}

// Переключает видео при выборе карточки.
function chooseCurrentVideo({
  baseUrl,
  videoData,
  cardLinksSelector,
  currentLinkClassName,
  mainVideo,
}) {
  const cardsList = document.querySelectorAll(cardLinksSelector);
  cardsList.forEach((item) => {
    item.onclick = async (e) => {
      e.preventDefault();
      cardsList.forEach((item) => {
        item.classList.remove(currentLinkClassName);
      });
      item.classList.add(currentLinkClassName);
      showPreloader(preloaderTmp, videoContainer);
      // find находит первое видео, у которого id совпадает с выбранной карточкой.
      const videoObj = videoData.find(
        (video) => String(video.id) === String(item.id)
      );
      setVideo({
        baseUrl,
        video: mainVideo,
        videoUrl: videoObj.video.url,
        posterUrl: videoObj.poster.url,
      });
      await waitForReadyVideo(mainVideo);
      await delay(preloaderWaitingTime);
      removePreloader(videoContainer, '.preloader');
    };
  });
}

function showError(container, errorTemplate, errorMessage) {
  const node = errorTemplate.content.cloneNode(true);
  node.querySelector('.error__title').textContent = errorMessage;
  container.append(node);
}

// Загружает следующую страницу карточек по кнопке.
function showMoreCards({
  dataArray,
  buttonTemplate,
  cardsList,
  buttonSelector,
  initialEndpoint,
  baseUrl,
  cardTmp,
}) {
  if (dataArray.pagination.page === dataArray.pagination.pageCount) return;
  const button = buttonTemplate.content.cloneNode(true);
  cardsContainer.append(button);
  const buttonInDOM = cardsContainer.querySelector(buttonSelector);
  // addEventListener — обработчик события: выполняем код после нажатия.
  buttonInDOM.addEventListener('click', async () => {
    const nextPage = dataArray.pagination.page + 1;
    const urlToFetch = `${initialEndpoint}pagination[page]=${nextPage}&`;
    try {
      const data = await (await fetch(urlToFetch)).json();
      buttonInDOM.remove();
      cardsOnPageState = cardsOnPageState.concat(data.results); // concat объединяет старый и новый массивы.
      appendCards({
        baseUrl,
        dataArray: data.results,
        cardTmp,
        container: cardsList,
      });
      chooseCurrentVideo({
        baseUrl: BASE_URL,
        videoData: cardsOnPageState,
        cardLinksSelector: '.content__card-link',
        currentLinkClassName: 'content__card-link_current',
        mainVideo: videoElement,
      });
      showMoreCards({
        dataArray: data,
        buttonTemplate,
        cardsList,
        buttonSelector,
        initialEndpoint,
        baseUrl,
        cardTmp,
      });
    } catch (err) {
      return err;
    }
  });
}
