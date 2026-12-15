const languages={ru:'Русский',en:'English',es:'Español',uk:'Українська'}
// RU | EN | ES | UK. User titles, file names and commands stay in their original form.
const translations=new Map(`
Свернуть|Minimize|Minimizar|Згорнути
Развернуть или восстановить|Maximize or restore|Maximizar o restaurar|Розгорнути або відновити
Закрыть|Close|Cerrar|Закрити
Чтение параметров NVIDIA…|Reading NVIDIA settings…|Leyendo ajustes de NVIDIA…|Читання параметрів NVIDIA…
Главная|Home|Inicio|Головна
Игры|Games|Juegos|Ігри
Драйверы|Drivers|Drivers|Драйвери
Графика|Graphics|Gráficos|Графіка
Система|System|Sistema|Система
Запись|Record|Grabar|Запис
Настройки|Settings|Ajustes|Параметри
Дисплеи|Displays|Pantallas|Дисплеї
Производительность|Performance|Rendimiento|Продуктивність
Моя система|My system|Mi sistema|Моя система
Программные настройки|Program settings|Ajustes de programa|Параметри програм
Глобальные настройки|Global settings|Ajustes globales|Загальні параметри
Обновить данные|Refresh|Actualizar|Оновити дані
Повторить|Retry|Reintentar|Повторити
Назад|Back|Atrás|Назад
Далее|Next|Siguiente|Далі
Драйвер NVIDIA|NVIDIA driver|Controlador NVIDIA|Драйвер NVIDIA
Пакеты драйвера в системе|Installed driver packages|Paquetes instalados|Установлені пакети драйвера
Нет связи с драйвером NVIDIA|Cannot reach the NVIDIA driver|No se puede acceder al controlador NVIDIA|Немає зв’язку з драйвером NVIDIA
Настройки дисплея|Display settings|Ajustes de pantalla|Параметри дисплея
Разрешение и масштаб экрана|Resolution and scaling|Resolución y escala|Роздільність і масштаб екрана
Настроить|Configure|Configurar|Налаштувати
Сайт NVIDIA|NVIDIA website|Sitio de NVIDIA|Сайт NVIDIA
Подробнее|Learn more|Más información|Докладніше
Драйвер|Driver|Controlador|Драйвер
Загрузка ГП|GPU utilization|Uso de GPU|Завантаження ГП
Температура ГП|GPU temperature|Temperatura de GPU|Температура ГП
Видеопамять|Video memory|Memoria de vídeo|Відеопам’ять
Частота ГП|GPU clock|Frecuencia de GPU|Частота ГП
Частота памяти|Memory clock|Frecuencia de memoria|Частота пам’яті
Загрузка контроллера памяти|Memory controller load|Carga del controlador de memoria|Завантаження контролера пам’яті
Энергопотребление|Power draw|Consumo|Споживання енергії
Вентилятор|Fan speed|Ventilador|Вентилятор
Драйвер NVIDIA не обнаружен|NVIDIA driver not detected|No se detectó el controlador NVIDIA|Драйвер NVIDIA не знайдено
Не удалось обновить показания NVIDIA|Could not refresh NVIDIA metrics|Error al actualizar los datos de NVIDIA|Не вдалося оновити показники NVIDIA
Библиотека|Library|Biblioteca|Бібліотека
Мониторинг|Monitoring|Monitorización|Моніторинг
Все игры|All games|Todos los juegos|Усі ігри
Обложки с сайта Epic|Load Epic covers online|Portadas en línea de Epic|Обкладинки із сайту Epic
Мои игры|My games|Mis juegos|Мої ігри
＋ Добавить игру|＋ Add game|＋ Añadir juego|＋ Додати гру
Поиск по названию|Search by name|Buscar por nombre|Пошук за назвою
Игры не найдены|No games found|No se encontraron juegos|Ігор не знайдено
Запустить|Play|Jugar|Запустити
Изменить|Edit|Editar|Змінити
Драйвер загружен|Driver loaded|Controlador cargado|Драйвер завантажено
Драйвер недоступен|Driver unavailable|Controlador no disponible|Драйвер недоступний
Проверить обновления|Check for updates|Buscar actualizaciones|Перевірити оновлення
Установленные пакеты|Installed packages|Paquetes instalados|Установлені пакети
Версия драйвера|Driver version|Versión del controlador|Версія драйвера
Обновляются только установленные пакеты драйвера NVIDIA. Если потребуются другие пакеты, установка остановится.|Only installed NVIDIA driver packages will be updated. Installation stops if other packages are required.|Solo se actualizarán los paquetes instalados del controlador NVIDIA. Si hacen falta otros paquetes, la instalación se detendrá.|Оновлюються лише встановлені пакети драйвера NVIDIA. Якщо потрібні інші пакети, установку буде зупинено.
Требуются checkupdates и pkexec|Requires checkupdates and pkexec|Se requieren checkupdates y pkexec|Потрібні checkupdates і pkexec
Идёт установка драйвера. Дождитесь завершения.|Installing the driver. Please wait.|Instalando el controlador. Espera a que termine.|Установлення драйвера. Зачекайте на завершення.
Проверяем репозитории…|Checking repositories…|Consultando repositorios…|Перевірка репозиторіїв…
Драйвер обновлён. Перезагрузите компьютер.|Driver updated. Restart your computer.|Controlador actualizado. Reinicia el equipo.|Драйвер оновлено. Перезавантажте комп’ютер.
Новых версий установленных драйверов нет.|Installed drivers are up to date.|Los controladores instalados están al día.|Нових версій установлених драйверів немає.
Пароль запросит системное окно Polkit.|Polkit will prompt for your password.|Polkit te pedirá la contraseña.|Polkit запитає пароль у системному вікні.
Обновить драйвер|Update driver|Actualizar controlador|Оновити драйвер
Обновить только эти пакеты?|Update only these packages?|¿Actualizar solo estos paquetes?|Оновити лише ці пакети?
В Arch Linux частичные обновления не поддерживаются. Даже при успешной проверке зависимостей возможна несовместимость.|Arch Linux does not support partial upgrades. Incompatibilities are possible even if dependency checks pass.|Arch Linux no admite actualizaciones parciales. Puede haber incompatibilidades aunque se cumplan las dependencias.|Arch Linux не підтримує часткові оновлення. Навіть після перевірки залежностей можлива несумісність.
Продолжить|Continue|Continuar|Продовжити
Отмена|Cancel|Cancelar|Скасувати
Добавить|Add|Añadir|Додати
Удалить|Remove|Eliminar|Видалити
Сохранить|Save|Guardar|Зберегти
Выбрать|Choose|Elegir|Вибрати
Сбросить|Reset|Restablecer|Скинути
Подтвердить удаление|Confirm removal|Confirmar eliminación|Підтвердити видалення
Игра из библиотеки Epic. Установка и запуск выполняются через официальный лаунчер.|This game is in your Epic library. Install and launch it through the official launcher.|Juego de tu biblioteca de Epic. Instálalo y ejecútalo desde el lanzador oficial.|Гра з бібліотеки Epic. Установлення та запуск через офіційний лаунчер.
Открыть установку|Open installer|Abrir instalador|Відкрити встановлення
Для отдельного профиля с FSR выберите установленный файл игры. Играм с обязательным входом через Epic может потребоваться запуск из лаунчера.|For an FSR profile, add the installed executable. Games that require Epic sign-in may need to start from the launcher.|Para crear un perfil con FSR, añade el ejecutable instalado. Los juegos que requieren una cuenta de Epic pueden necesitar el lanzador.|Для профілю з FSR додайте встановлений файл гри. Ігри з обов’язковим входом через Epic можуть потребувати запуску з лаунчера.
＋ Добавить файл игры|＋ Add game file|＋ Añadir archivo del juego|＋ Додати файл гри
Изменить игру|Edit game|Editar juego|Змінити гру
Добавить игру|Add game|Añadir juego|Додати гру
Выбрать файл|Select file|Elegir archivo|Вибрати файл
Выбрать папку|Select folder|Elegir carpeta|Вибрати теку
Файл игры|Game file|Archivo del juego|Файл гри
Название|Name|Nombre|Назва
Запуск через|Run with|Ejecutar con|Запуск через
Свой Wine / Proton|Custom Wine / Proton|Otro Wine / Proton|Власний Wine / Proton
Для Proton выберите файл proton, для Wine — wine. Proton запускается через umu-run.|Select the proton or wine executable. Proton runs through umu-run.|Elige el ejecutable proton o wine. Proton usa umu-run.|Виберіть файл proton або wine. Proton запускається через umu-run.
Префикс|Prefix|Prefijo|Префікс
Отдельный для этой игры|Dedicated to this game|Exclusivo de este juego|Окремий для цієї гри
Убрать из списка|Remove from list|Quitar de la lista|Прибрати зі списку
Выберите файл игры вручную|Select the game file manually|Selecciona el archivo del juego|Виберіть файл гри вручну
Разрешение для одной игры|Per-game resolution|Resolución de este juego|Роздільність для однієї гри
Добавляет один размер в меню игры вместо общего списка|Offer a single size in place of the shared list|Añade un solo tamaño en lugar de la lista compartida|Додає один розмір замість спільного списку
Старый фильтр отключён. Выберите новый режим.|Previous filter disabled. Choose a new mode.|El filtro anterior está desactivado. Elige otro modo.|Старий фільтр вимкнено. Виберіть новий режим.
Фильтр включается только для этой игры|Only applies to this game|Solo se aplica a este juego|Фільтр діє лише для цієї гри
Выберите Proton-CachyOS или Wine-CachyOS. В полноэкранном режиме игры выберите указанный размер. Используется X11.|Choose Proton-CachyOS or Wine-CachyOS, then select the indicated resolution in fullscreen. Uses X11.|Elige Proton-CachyOS o Wine-CachyOS y selecciona la resolución indicada a pantalla completa. Usa X11.|Виберіть Proton-CachyOS або Wine-CachyOS і вкажіть цей розмір у повноекранному режимі гри. Використовується X11.
Экспериментальный слой Radiant для нативных Vulkan-игр. Выберите полноэкранный режим. Для игр с античитом используйте встроенное масштабирование.|Experimental Radiant layer for native Vulkan games. Use fullscreen. For games with anti-cheat, use the built-in scaling options.|Capa experimental Radiant para juegos Vulkan nativos. Usa pantalla completa. En juegos con antitrampas usa el escalado integrado.|Експериментальний шар Radiant для нативних ігор Vulkan. Виберіть повноекранний режим. Для ігор з античітом використовуйте вбудоване масштабування.
FSR Vulkan недоступен|Vulkan FSR unavailable|FSR para Vulkan no disponible|FSR Vulkan недоступний
Масштабирование в играх|Game upscaling|Reescalado en juegos|Масштабування в іграх
Выкл.|Off|No|Вимк.
Вкл.|On|Sí|Увімк.
Разрешение рендеринга|Render resolution|Resolución de renderizado|Роздільність рендерингу
Резкость|Sharpness|Nitidez|Різкість
Включается в совместимой игре|Enable in supported games|Activar en juegos compatibles|Увімкніть у сумісній грі
Требуется GeForce RTX|Requires GeForce RTX|Requiere GeForce RTX|Потрібна GeForce RTX
Разрешения в меню игры|In-game resolutions|Resoluciones del juego|Роздільності в меню гри
Изменить список|Edit list|Editar lista|Змінити список
Нужны Wayland, xwayland-satellite, xauth и xrandr|Requires Wayland, xwayland-satellite, xauth and xrandr|Requiere Wayland, xwayland-satellite, xauth y xrandr|Потрібні Wayland, xwayland-satellite, xauth і xrandr
Профиль запуска|Launch profile|Perfil de inicio|Профіль запуску
Видеокарта|Graphics card|Tarjeta gráfica|Відеокарта
Выбор системы|System default|Predeterminado del sistema|Вибір системи
Аппаратное ускорение PhysX|PhysX acceleration|Aceleración PhysX|Апаратне прискорення PhysX
Для совместимых игр через Proton-CachyOS. Включает PRIME.|For supported Proton-CachyOS games. Enables PRIME.|Para juegos compatibles con Proton-CachyOS. Activa PRIME.|Для сумісних ігор через Proton-CachyOS. Вмикає PRIME.
Максимальная частота кадров|Max frame rate|Límite de fotogramas|Максимальна частота кадрів
Без ограничения|Unlimited|Sin límite|Без обмежень
Для игр с DXVK|For DXVK games|Para juegos con DXVK|Для ігор з DXVK
Настройки приложения|Application settings|Ajustes de la aplicación|Параметри застосунку
Для OpenGL на NVIDIA|For NVIDIA OpenGL|Para OpenGL de NVIDIA|Для OpenGL на NVIDIA
Оверлей MangoHud|MangoHud overlay|Superposición MangoHud|Оверлей MangoHud
Статистика в играх Vulkan|Vulkan game metrics|Estadísticas en juegos Vulkan|Статистика в іграх Vulkan
MangoHud не установлен|MangoHud is not installed|MangoHud no está instalado|MangoHud не встановлено
Профиль сохранён|Profile saved|Perfil guardado|Профіль збережено
Настройки по умолчанию|Default settings|Ajustes predeterminados|Типові параметри
Сохранить профиль|Save profile|Guardar perfil|Зберегти профіль
Подключение профиля к Steam|Link profile to Steam|Vincular perfil a Steam|Підключення профілю до Steam
В Steam откройте «Свойства → Общие → Параметры запуска» игры и один раз вставьте строку целиком. В терминале %command% не работает.|In Steam, paste the entire line once under Properties → General → Launch Options. %command% only works in Steam.|Pega la línea completa una vez en Propiedades → General → Parámetros de lanzamiento de Steam. %command% solo funciona en Steam.|У Steam вставте весь рядок один раз у Властивості → Загальні → Параметри запуску. У терміналі %command% не працює.
Скопировать команду|Copy command|Copiar comando|Скопіювати команду
Профиль применяется при запуске игры из приложения.|Launch the game from this app to apply its profile.|Inicia el juego desde esta aplicación para usar el perfil.|Профіль застосовується під час запуску гри із застосунку.
По умолчанию|Default|Predeterminado|Типово
Вертикальная синхронизация|Vertical sync|Sincronización vertical|Вертикальна синхронізація
Анизотропная фильтрация|Anisotropic filtering|Filtrado anisotrópico|Анізотропна фільтрація
Потоковая оптимизация|Threaded optimization|Optimización por subprocesos|Потокова оптимізація
Кэш шейдеров на диске|Shader disk cache|Caché de sombreadores en disco|Кеш шейдерів на диску
Повышение резкости|Image sharpening|Enfoque de imagen|Підвищення різкості
Индикатор графики NVIDIA|NVIDIA graphics indicator|Indicador gráfico NVIDIA|Індикатор графіки NVIDIA
Параметры драйвера OpenGL|OpenGL driver settings|Ajustes del controlador OpenGL|Параметри драйвера OpenGL
Степень резкости|Sharpness level|Nivel de nitidez|Рівень різкості
Профиль NVIDIA действует на вновь запущенные приложения OpenGL текущего пользователя.|The NVIDIA profile applies to newly launched OpenGL apps for this user.|El perfil NVIDIA se aplica a las aplicaciones OpenGL que inicie este usuario.|Профіль NVIDIA діє для нових запусків програм OpenGL поточного користувача.
Параметры KDE|KDE settings|Ajustes de KDE|Параметри KDE
Свойства дисплея|Display properties|Propiedades de pantalla|Властивості дисплея
Сбросить изменения|Discard changes|Descartar cambios|Скасувати зміни
＋ Своё разрешение|＋ Custom resolution|＋ Resolución personalizada|＋ Власна роздільність
Своё разрешение|Custom resolution|Resolución personalizada|Власна роздільність
Разрешение|Resolution|Resolución|Роздільність
Частота обновления|Refresh rate|Frecuencia de actualización|Частота оновлення
Масштаб|Scale|Escala|Масштаб
Подключение|Connection|Conexión|Підключення
Ориентация|Orientation|Orientación|Орієнтація
Альбомная|Landscape|Horizontal|Альбомна
Влево|Left|Izquierda|Ліворуч
Вправо|Right|Derecha|Праворуч
Перевёрнутая|Inverted|Invertida|Перевернута
Яркость|Brightness|Brillo|Яскравість
Без подтверждения экран вернётся к прежним настройкам через 15 секунд.|Display settings revert after 15 seconds unless confirmed.|La pantalla volverá a los ajustes anteriores en 15 segundos si no confirmas.|Без підтвердження екран повернеться до попередніх параметрів через 15 секунд.
Применить|Apply|Aplicar|Застосувати
Сохранить настройки?|Keep these settings?|¿Guardar los ajustes?|Зберегти параметри?
Возврат через|Reverting in|Se revertirá en|Повернення через
Вернуть|Revert|Revertir|Повернути
Настройки сохранены|Settings saved|Ajustes guardados|Параметри збережено
Прежние настройки восстановлены|Previous settings restored|Ajustes anteriores restaurados|Попередні параметри відновлено
В меню игр|In-game menus|Menús de juegos|У меню ігор
Рабочий стол KDE|KDE desktop|Escritorio KDE|Стільниця KDE
Ширина|Width|Ancho|Ширина
Высота|Height|Alto|Висота
пикс.|px|px|пікс.
Тайминги|Timings|Temporización|Таймінги
CVT с уменьшенным гашением|CVT reduced blanking|CVT con borrado reducido|CVT зі скороченим гасінням
Стандартные CVT|Standard CVT|CVT estándar|Стандартні CVT
Используется|In use|En uso|Використовується
Шаблоны|Presets|Preajustes|Шаблони
KDE добавит режим в список. Чтобы переключить экран, нажмите «Применить» и подтвердите выбор за 15 секунд.|KDE will add the mode to the list. Click Apply and confirm within 15 seconds to switch modes.|KDE añadirá el modo a la lista. Pulsa Aplicar y confirma en 15 segundos para cambiar de modo.|KDE додасть режим до списку. Натисніть «Застосувати» й підтвердьте вибір за 15 секунд.
Добавленные режимы|Added modes|Modos añadidos|Додані режими
Введите частоту от 10 до 1000 Гц, например 59,94.|Enter a refresh rate from 10 to 1000 Hz, such as 59.94.|Introduce una frecuencia de 10 a 1000 Hz, por ejemplo 59,94.|Введіть частоту від 10 до 1000 Гц, наприклад 59,94.
Масштабирование|Scaling|Escalado|Масштабування
Сохранить пропорции|Keep aspect ratio|Mantener proporciones|Зберегти пропорції
Растянуть на весь экран|Stretch to full screen|Estirar a pantalla completa|Розтягнути на весь екран
Список пока пуст|List is empty|Lista vacía|Список порожній
Подключите профиль в разделе «Графика → Разрешения в меню игры».|Enable a profile in Graphics → In-game resolutions.|Activa un perfil en Gráficos → Resoluciones del juego.|Підключіть профіль у розділі «Графіка → Роздільності в меню гри».
После перезапуска игры выберите разрешение в полноэкранном режиме. Рабочий стол и текущие настройки игры сохранятся.|Restart the game and choose the resolution in fullscreen mode. Current desktop and game settings are preserved.|Reinicia el juego y elige una resolución en pantalla completa. Se conservan los ajustes actuales del escritorio y del juego.|Після перезапуску гри виберіть роздільність у повноекранному режимі. Параметри стільниці та гри збережуться.
Дополнительные разрешения|Extra resolutions|Resoluciones adicionales|Додаткові роздільності
Пока нет добавленных разрешений|No resolutions added yet|Aún no se han añadido resoluciones|Ще немає доданих роздільностей
Готово|Done|Listo|Готово
Адаптивный|Adaptive|Adaptativo|Адаптивний
Максимальная производительность|Maximum performance|Máximo rendimiento|Максимальна продуктивність
Автоматический|Automatic|Automático|Автоматичний
Сбалансированный|Balanced|Equilibrado|Збалансований
Энергосбережение|Power saver|Ahorro de energía|Енергозбереження
Состояние питания|Power state|Estado energético|Стан живлення
Управление питанием|Power management|Gestión de energía|Керування живленням
Режим PowerMizer|PowerMizer mode|Modo PowerMizer|Режим PowerMizer
Недоступно|Unavailable|No disponible|Недоступно
Параметр драйвера NVIDIA для текущего сеанса|NVIDIA driver setting for this session|Ajuste del controlador NVIDIA para esta sesión|Параметр драйвера NVIDIA для поточного сеансу
Профиль питания Linux|Linux power profile|Perfil de energía de Linux|Профіль живлення Linux
Влияет на энергопотребление всей системы|Affects system-wide power use|Afecta al consumo de todo el sistema|Впливає на енергоспоживання всієї системи
Графики строятся по последним 60 замерам. Частоту опроса можно изменить в настройках приложения.|Charts show the last 60 samples. Change the sampling interval in Settings.|Los gráficos muestran las últimas 60 muestras. Cambia el intervalo en Ajustes.|Графіки показують останні 60 вимірювань. Інтервал можна змінити в параметрах застосунку.
Информация о системе|System information|Información del sistema|Відомості про систему
Скопировать|Copy|Copiar|Скопіювати
Видеокарта NVIDIA|NVIDIA graphics card|Tarjeta gráfica NVIDIA|Відеокарта NVIDIA
Модель|Model|Modelo|Модель
Выделенная видеопамять|Dedicated video memory|Memoria de vídeo dedicada|Виділена відеопам’ять
Ядра CUDA|CUDA cores|Núcleos CUDA|Ядра CUDA
Вычислительная возможность CUDA|CUDA compute capability|Capacidad de cómputo CUDA|Обчислювальна здатність CUDA
Макс. частота ГП|Max GPU clock|Frecuencia máx. de GPU|Макс. частота ГП
Шина|Bus|Bus|Шина
Версия VBIOS|VBIOS version|Versión de VBIOS|Версія VBIOS
Компьютер|Computer|Equipo|Комп’ютер
ОС|OS|SO|ОС
Графическая сессия|Desktop session|Sesión gráfica|Графічний сеанс
Ядро|Kernel|Núcleo|Ядро
Процессор|Processor|Procesador|Процесор
Оперативная память|System memory|Memoria RAM|Оперативна пам’ять
Настройка PhysX|PhysX settings|Ajustes de PhysX|Налаштування PhysX
Аппаратное ускорение физики в совместимых играх через Proton-CachyOS|Hardware physics acceleration in supported games with Proton-CachyOS|Aceleración de físicas por hardware en juegos compatibles con Proton-CachyOS|Апаратне прискорення фізики в сумісних іграх через Proton-CachyOS
Выбрать игру|Choose game|Elegir juego|Вибрати гру
Компоненты|Components|Componentes|Компоненти
Графический процессор|Graphics processor|Procesador gráfico|Графічний процесор
Не найден|Not found|No encontrado|Не знайдено
Библиотека CUDA|CUDA library|Biblioteca CUDA|Бібліотека CUDA
Обнаружено|Detected|Detectado|Виявлено
Не найдено|Not found|No encontrado|Не знайдено
Проверить GPU|Test GPU|Probar GPU|Перевірити GPU
Как включить ускорение|Enable acceleration|Activar aceleración|Як увімкнути прискорення
В Steam выберите Proton-CachyOS в разделе совместимости игры.|Select Proton-CachyOS in the game’s Steam compatibility settings.|Selecciona Proton-CachyOS en los ajustes de compatibilidad del juego en Steam.|У Steam виберіть Proton-CachyOS у розділі сумісності гри.
В «Графике» выберите игру, включите PhysX и сохраните профиль.|In Graphics, choose the game, enable PhysX and save the profile.|En Gráficos, elige el juego, activa PhysX y guarda el perfil.|У розділі «Графіка» виберіть гру, увімкніть PhysX і збережіть профіль.
Скопируйте команду профиля в параметры запуска Steam. В самой игре включите PhysX, если такая настройка есть.|Paste the profile command into Steam Launch Options. Enable PhysX in the game if available.|Pega el comando del perfil en los parámetros de lanzamiento de Steam. Activa PhysX en el juego si está disponible.|Скопіюйте команду профілю в параметри запуску Steam. Увімкніть PhysX у грі, якщо такий параметр є.
Документация Proton-CachyOS|Proton-CachyOS documentation|Documentación de Proton-CachyOS|Документація Proton-CachyOS
Linux-драйвер не предоставляет общего переключателя CPU / GPU для PhysX. Профиль включает PRIME и PROTON_NVIDIA_LIBS=1. Фактическое ускорение зависит от игры, версии PhysX и Proton. Проверка PRIME показывает только адаптер OpenGL.|The Linux driver has no global CPU/GPU switch for PhysX. The profile enables PRIME and PROTON_NVIDIA_LIBS=1. Acceleration depends on the game, PhysX and Proton versions. The PRIME test only detects the OpenGL adapter.|El controlador Linux carece de selector global de CPU/GPU para PhysX. El perfil activa PRIME y PROTON_NVIDIA_LIBS=1. La aceleración depende del juego y las versiones de PhysX y Proton. La prueba PRIME solo identifica el adaptador OpenGL.|Драйвер Linux не має загального перемикача CPU / GPU для PhysX. Профіль вмикає PRIME і PROTON_NVIDIA_LIBS=1. Прискорення залежить від гри, версій PhysX і Proton. Перевірка PRIME показує лише адаптер OpenGL.
Язык интерфейса|Language|Idioma|Мова інтерфейсу
Обновление показаний|Sensor polling|Actualización de datos|Оновлення показників
Вручную|Manual|Manual|Вручну
Каждую секунду|Every second|Cada segundo|Щосекунди
Каждые 2 секунды|Every 2 seconds|Cada 2 segundos|Кожні 2 секунди
Каждые 5 секунд|Every 5 seconds|Cada 5 segundos|Кожні 5 секунд
Каждые 10 секунд|Every 10 seconds|Cada 10 segundos|Кожні 10 секунд
При сворачивании окна опрос приостанавливается.|Polling pauses when minimized.|La actualización se pausa al minimizar.|Опитування призупиняється при згортанні.
Открывать при запуске|Startup page|Página inicial|Відкривати під час запуску
Панель управления драйвером|Driver control panel|Panel del controlador|Панель керування драйвером
Настройки дисплея KDE|KDE display settings|Ajustes de pantalla de KDE|Параметри дисплея KDE
Открыть|Open|Abrir|Відкрити
О приложении|About|Acerca de|Про застосунок
Неофициальное приложение для Linux и KDE Plasma. Интерфейс создан по образцу NVIDIA App. NVIDIA и GeForce — товарные знаки NVIDIA Corporation.|Unofficial Linux and KDE Plasma app inspired by NVIDIA App. NVIDIA and GeForce are trademarks of NVIDIA Corporation.|Aplicación no oficial para Linux y KDE Plasma inspirada en NVIDIA App. NVIDIA y GeForce son marcas de NVIDIA Corporation.|Неофіційний застосунок для Linux та KDE Plasma за зразком NVIDIA App. NVIDIA і GeForce є торговельними марками NVIDIA Corporation.
Руководство|Guide (Russian)|Guía (en ruso)|Посібник (російською)
Готово к записи|Ready to record|Listo para grabar|Готово до запису
Выберите источник в системном окне|Select a source in the system dialog|Elige una fuente en el diálogo del sistema|Виберіть джерело в системному вікні
Мгновенный повтор включён|Instant replay enabled|Repetición instantánea activa|Миттєвий повтор увімкнено
Идёт запись|Recording|Grabando|Триває запис
Пауза|Pause|Pausa|Пауза
Завершение записи…|Finishing recording…|Finalizando grabación…|Завершення запису…
Сохранить повтор|Save replay|Guardar repetición|Зберегти повтор
Остановить|Stop|Detener|Зупинити
Включить повтор|Enable replay|Activar repetición|Увімкнути повтор
Начать запись|Start recording|Iniciar grabación|Почати запис
Захват видео|Video capture|Captura de vídeo|Захоплення відео
Открыть папку|Open folder|Abrir carpeta|Відкрити теку
Установите GPU Screen Recorder|Install GPU Screen Recorder|Instala GPU Screen Recorder|Установіть GPU Screen Recorder
Параметры записи|Recording settings|Ajustes de grabación|Параметри запису
Мгновенный повтор|Instant replay|Repetición instantánea|Миттєвий повтор
Частота кадров|Frame rate|Fotogramas por segundo|Частота кадрів
Качество|Quality|Calidad|Якість
Среднее|Medium|Media|Середня
Высокое|High|Alta|Висока
Очень высокое|Very high|Muy alta|Дуже висока
Ультра|Ultra|Ultra|Ультра
Кодировщик|Encoder|Codificador|Кодувальник
Системный звук|System audio|Audio del sistema|Системний звук
Микрофон|Microphone|Micrófono|Мікрофон
Горячие клавиши|Keyboard shortcuts|Atajos de teclado|Гарячі клавіші
Галерея|Gallery|Galería|Галерея
Воспроизвести|Play|Reproducir|Відтворити
Здесь появятся записи и повторы|Recordings and replays will appear here|Aquí aparecerán las grabaciones y repeticiones|Тут з’являться записи та повтори
В Wayland выберите окно или экран в системном диалоге. Alt + F9 запускает и останавливает запись, Alt + F10 сохраняет повтор. При закрытии приложения запись завершится.|On Wayland, select a window or screen in the system dialog. Alt + F9 starts and stops recording. Alt + F10 saves a replay. Closing the app ends recording.|En Wayland, elige una ventana o pantalla en el diálogo del sistema. Alt + F9 inicia y detiene la grabación. Alt + F10 guarda una repetición. Al cerrar la aplicación finaliza la grabación.|У Wayland виберіть вікно або екран у системному діалозі. Alt + F9 починає та зупиняє запис, Alt + F10 зберігає повтор. Коли застосунок закриється, запис завершиться.
Запись сохранена|Recording saved|Grabación guardada|Запис збережено
Сначала включите мгновенный повтор|Enable instant replay first|Primero activa la repetición instantánea|Спочатку ввімкніть миттєвий повтор
Не удалось зарегистрировать горячие клавиши|Could not register shortcuts|No se pudieron registrar los atajos|Не вдалося зареєструвати гарячі клавіші
Данные обновлены|Data refreshed|Datos actualizados|Дані оновлено
Режим питания применён|Power mode applied|Modo de energía aplicado|Застосовано режим живлення
Профиль OpenGL применён|OpenGL profile applied|Perfil OpenGL aplicado|Профіль OpenGL застосовано
Изменения не сохранены|Unsaved changes|Cambios sin guardar|Зміни не збережено
Профиль сохранён. Проверьте параметры запуска Steam.|Profile saved. Check Steam Launch Options.|Perfil guardado. Revisa los parámetros de lanzamiento de Steam.|Профіль збережено. Перевірте параметри запуску Steam.
Вставьте в Steam → Свойства игры → Параметры запуска|Paste in Steam → Properties → Launch Options|Pega en Steam → Propiedades → Parámetros de lanzamiento|Вставте в Steam → Властивості гри → Параметри запуску
Сведения скопированы|Copied|Datos copiados|Відомості скопійовано
Файл игры не найден|Game file not found|No se encontró el archivo del juego|Файл гри не знайдено
Выберите Wine или Proton|Select Wine or Proton|Elige Wine o Proton|Виберіть Wine або Proton
Разрешите запуск файла в его свойствах|Allow execution in file properties|Permite la ejecución en las propiedades del archivo|Дозвольте запуск у властивостях файлу
Проверьте путь к Wine или Proton|Check the Wine or Proton path|Comprueba la ruta de Wine o Proton|Перевірте шлях до Wine або Proton
Для Proton нужны файл proton и umu-run|Proton requires the proton executable and umu-run|Proton requiere el ejecutable proton y umu-run|Для Proton потрібні файл proton та umu-run
Проверьте папку префикса|Check the prefix folder|Comprueba la carpeta del prefijo|Перевірте теку префікса
Игра уже добавлена|Game already added|El juego ya está añadido|Гру вже додано
Укажите название игры|Enter a game name|Escribe el nombre del juego|Введіть назву гри
Установка отменена|Installation cancelled|Instalación cancelada|Установлення скасовано
Установка не выполнена|Installation failed|Error de instalación|Установлення не виконано
Дождитесь окончания установки|Wait until installation finishes|Espera a que termine la instalación|Дочекайтеся завершення встановлення
Такое разрешение уже добавлено.|This resolution already exists.|Esta resolución ya existe.|Цю роздільність уже додано.
Гц|Hz|Hz|Гц
МГц|MHz|MHz|МГц
МБ|MB|MB|МБ
ГиБ|GiB|GiB|ГіБ
Вт|W|W|Вт
с|s|s|с
МБ видеопамяти|MB of video memory|MB de memoria de vídeo|МБ відеопам’яті
Установлена версия|Installed version|Versión instalada|Установлена версія
для Linux|for Linux|para Linux|для Linux
Адаптер|Adapter|Adaptador|Адаптер
(родное)|(native)|(nativa)|(рідна)
Игровые профили|Game profiles|Perfiles de juego|Ігрові профілі
Сейчас|Current|Actual|Зараз
при|at|a|при
кадр/с|FPS|FPS|кадр/с
Удалено|Removed|Eliminado|Видалено
Добавлено|Added|Añadido|Додано
и ещё|and more|y más|і ще
`.trim().split('\n').map(line=>{const parts=line.split('|');return [parts[0],parts]}))
let locale=0
function translateText(text){
  if(!locale||!/[а-яё]/i.test(text))return text
  const key=text.trim(),match=translations.get(key)
  if(match)return text.replace(key,match[locale])
  return text.replace(/МБ видеопамяти|Установлена версия|для Linux|Игровые профили|\(родное\)|и ещё|кадр\/с|[а-яё]+/gi,word=>translations.get(word)?.[locale]??word)
}
function translateTree(root){
  if(!locale)return
  if(root.nodeType===3){
    if(!root.parentElement?.closest('[translate=no],script,style,#gamePath,#runner,#language')){
      const value=translateText(root.data)
      if(root.data!==value)root.data=value
    }
    return
  }
  if(root.nodeType!==1||root.matches('[translate=no],script,style,#gamePath,#runner,#language'))return
  for(const key of ['title','placeholder','aria-label']){
    if(root.hasAttribute(key)&&!root.dataset.act?.startsWith('game:'))root.setAttribute(key,translateText(root.getAttribute(key)))
  }
  for(const child of root.childNodes)translateTree(child)
}
function changeLanguage(code){
  locale=Math.max(0,Object.keys(languages).indexOf(code))
  document.documentElement.lang=Object.keys(languages)[locale]
  document.querySelectorAll('#title button').forEach((el,i)=>el.title=translateText(['Свернуть','Развернуть или восстановить','Закрыть'][i]))
  document.querySelector('#customModal').setAttribute('aria-label',translateText('Своё разрешение'))
}
changeLanguage(localStorage.getItem('lang')||'ru')
translateTree(document.body)
new MutationObserver(records=>{
  if(locale)for(const record of records)for(const node of record.addedNodes)translateTree(node)
}).observe(document.body,{childList:true,subtree:true})
