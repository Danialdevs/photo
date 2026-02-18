import { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';

const DISPLAY_TIME = 30; // 15 seconds
const FADE_DURATION = 800; // 0.8 seconds for fade animation

export default function Monitor() {
  const [currentImage, setCurrentImage] = useState(null);
  const [currentQrUrl, setCurrentQrUrl] = useState(null);
  const [queueLength, setQueueLength] = useState(0);
  const [timeLeft, setTimeLeft] = useState(DISPLAY_TIME);
  const [timerKey, setTimerKey] = useState(0);
  const [fadeState, setFadeState] = useState('in');
  const [isLooping, setIsLooping] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  
  const newPhotosQueue = useRef([]);
  const shownPhotos = useRef([]);
  const loopIndex = useRef(0);
  const lastSwitchTimeRef = useRef(Date.now());
  const currentImageRef = useRef(null);
  const currentPhotoIdRef = useRef(null);
  const isTransitioningRef = useRef(false);
  const preloadedImages = useRef(new Map()); // Кэш предзагруженных картинок
  const isInitialLoadDone = useRef(false); // Флаг первоначальной загрузки

  // Предзагрузка картинки
  const preloadImage = (url) => {
    if (!url || preloadedImages.current.has(url)) return;
    
    const img = new Image();
    img.onload = () => {
      preloadedImages.current.set(url, true);
    };
    img.src = url;
  };

  // Предзагрузка следующих картинок
  const preloadNext = () => {
    // Предзагружаем из новой очереди
    newPhotosQueue.current.slice(0, 3).forEach(p => preloadImage(p.public_url));
    
    // Предзагружаем из показанных (для режима повтора)
    if (shownPhotos.current.length > 0) {
      const nextLoopIdx = loopIndex.current % shownPhotos.current.length;
      preloadImage(shownPhotos.current[nextLoopIdx]?.public_url);
    }
  };

  useEffect(() => {
    const fetchPhotos = async () => {
      try {
        // При первой загрузке - получаем ВСЕ фото (включая уже показанные)
        // При последующих запросах - только новые
        const url = isInitialLoadDone.current 
          ? '/api/photos' 
          : '/api/photos?includeDisplayed=true';
        
        const res = await fetch(url);
        const photos = await res.json();
        
        // Первая загрузка - распределяем фото по очередям
        if (!isInitialLoadDone.current) {
          isInitialLoadDone.current = true;
          
          // Разделяем на показанные и новые
          const displayed = photos.filter(p => p.displayed === 1);
          const notDisplayed = photos.filter(p => !p.displayed || p.displayed === 0);
          
          // Сортируем по id (хронологически)
          shownPhotos.current = displayed.sort((a, b) => a.id - b.id);
          newPhotosQueue.current = notDisplayed.sort((a, b) => a.id - b.id);
          
          // Предзагружаем все картинки
          [...shownPhotos.current, ...newPhotosQueue.current].forEach(p => preloadImage(p.public_url));
          
          setQueueLength(newPhotosQueue.current.length);
          
          console.log(`[Monitor] Loaded ${shownPhotos.current.length} shown photos, ${newPhotosQueue.current.length} new photos`);
          return;
        }
        
        // Последующие запросы - добавляем только новые фото
        const existingIds = new Set([
          ...newPhotosQueue.current.map(p => p.id),
          ...shownPhotos.current.map(p => p.id)
        ]);
        
        const newPhotos = photos.filter(p => 
          p.public_url && !existingIds.has(p.id)
        );
        
        if (newPhotos.length > 0) {
          const sorted = newPhotos.sort((a, b) => a.id - b.id);
          newPhotosQueue.current = [...newPhotosQueue.current, ...sorted];
          setQueueLength(newPhotosQueue.current.length);
          setIsLooping(false);
          
          // Сразу предзагружаем новые
          sorted.forEach(p => preloadImage(p.public_url));
          
          // СРАЗУ показываем новое фото!
          if (!isTransitioningRef.current && currentImageRef.current) {
            isTransitioningRef.current = true;
            setFadeState('out');
            setTimeout(() => {
              const nextPhoto = newPhotosQueue.current.shift();
              if (nextPhoto) {
                shownPhotos.current.push(nextPhoto);
                fetch('/api/photos', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id: nextPhoto.id })
                }).catch(console.error);
                showPhoto(nextPhoto);
              }
              isTransitioningRef.current = false;
              setQueueLength(newPhotosQueue.current.length);
            }, FADE_DURATION);
          }
        }
      } catch (err) {
        console.error(err);
      }
    };

    const getNextPhoto = () => {
      if (newPhotosQueue.current.length > 0) {
        const photo = newPhotosQueue.current.shift();
        shownPhotos.current.push(photo);
        fetch('/api/photos', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: photo.id })
        }).catch(console.error);
        setIsLooping(false);
        return photo;
      }
      
      if (shownPhotos.current.length > 0) {
        setIsLooping(true);
        const photo = shownPhotos.current[loopIndex.current % shownPhotos.current.length];
        loopIndex.current = (loopIndex.current + 1) % shownPhotos.current.length;
        return photo;
      }
      
      return null;
    };

    const showPhoto = (photo) => {
      if (!photo) {
        currentImageRef.current = null;
        currentPhotoIdRef.current = null;
        setCurrentImage(null);
        setCurrentQrUrl(null);
        return;
      }
      
      currentImageRef.current = photo.public_url;
      currentPhotoIdRef.current = photo.id;
      setCurrentImage(photo.public_url);
      setCurrentQrUrl(photo.public_url);
      setFadeState('in');
      setImageLoaded(preloadedImages.current.has(photo.public_url));
      lastSwitchTimeRef.current = Date.now();
      setQueueLength(newPhotosQueue.current.length);
      setTimeLeft(DISPLAY_TIME);
      setTimerKey(k => k + 1);
      
      // Предзагружаем следующие
      preloadNext();
    };

    const switchToNext = () => {
      const nextPhoto = getNextPhoto();
      showPhoto(nextPhoto);
      isTransitioningRef.current = false;
    };

    // Expose functions for manual navigation
    window.goToNext = () => {
      if (isTransitioningRef.current) return;
      const hasContent = newPhotosQueue.current.length > 0 || shownPhotos.current.length > 0;
      if (hasContent) {
        isTransitioningRef.current = true;
        setFadeState('out');
        setTimeout(switchToNext, FADE_DURATION);
      }
    };

    window.goToPrev = () => {
      if (isTransitioningRef.current) return;
      if (shownPhotos.current.length > 0) {
        isTransitioningRef.current = true;
        // Move back 2 positions (current + previous)
        loopIndex.current = (loopIndex.current - 2 + shownPhotos.current.length) % shownPhotos.current.length;
        setIsLooping(true);
        setFadeState('out');
        setTimeout(() => {
          const photo = shownPhotos.current[loopIndex.current];
          loopIndex.current = (loopIndex.current + 1) % shownPhotos.current.length;
          showPhoto(photo);
          isTransitioningRef.current = false;
        }, FADE_DURATION);
      }
    };

    const updateDisplay = () => {
      if (isTransitioningRef.current) return;
      
      const now = Date.now();
      const timeSinceSwitch = now - lastSwitchTimeRef.current;
      const remaining = Math.max(0, DISPLAY_TIME - Math.floor(timeSinceSwitch / 1000));
      setTimeLeft(remaining);
      
      if (!currentImageRef.current) {
        const photo = getNextPhoto();
        if (photo) {
          showPhoto(photo);
        }
        return;
      }

      // Предзагружаем за 5 сек до переключения
      if (remaining === 5) {
        preloadNext();
      }

      if (timeSinceSwitch >= DISPLAY_TIME * 1000) {
        const hasContent = newPhotosQueue.current.length > 0 || shownPhotos.current.length > 0;
        
        if (hasContent) {
          isTransitioningRef.current = true;
          setFadeState('out');
          setTimeout(switchToNext, FADE_DURATION);
        }
      }
    };

    fetchPhotos().then(() => {
      setTimeout(updateDisplay, 100);
    });
    
    const fetchInterval = setInterval(fetchPhotos, 3000); // Проверяем новые фото раз в 3 сек
    const displayInterval = setInterval(updateDisplay, 500);

    // Keyboard navigation
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        window.goToNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        window.goToPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // BroadcastChannel для управления с админки
    const channel = new BroadcastChannel('phoyo-monitor');
    channel.onmessage = (event) => {
      if (event.data === 'next') {
        window.goToNext();
      } else if (event.data === 'prev') {
        window.goToPrev();
      } else if (event.data?.type === 'show' && event.data?.photo) {
        // Показать конкретное фото
        if (isTransitioningRef.current) return;
        isTransitioningRef.current = true;
        setFadeState('out');
        setTimeout(() => {
          const photo = event.data.photo;
          // Добавляем в показанные если ещё нет
          if (!shownPhotos.current.find(p => p.id === photo.id)) {
            shownPhotos.current.push(photo);
          }
          // Убираем из очереди новых если там есть
          newPhotosQueue.current = newPhotosQueue.current.filter(p => p.id !== photo.id);
          showPhoto(photo);
          isTransitioningRef.current = false;
        }, FADE_DURATION);
      }
    };

    return () => {
      clearInterval(fetchInterval);
      clearInterval(displayInterval);
      window.removeEventListener('keydown', handleKeyDown);
      channel.close();
    };
  }, []);

  const handleImageLoad = () => {
    setImageLoaded(true);
    if (currentImage) {
      preloadedImages.current.set(currentImage, true);
    }
  };

  return (
    <div className="monitor-simple">
      {currentImage ? (
        <div className={`monitor-content fade-${fadeState}`}>
          <img 
            src={currentImage} 
            alt="" 
            className={`monitor-image ${imageLoaded ? 'loaded' : 'loading'}`}
            onLoad={handleImageLoad}
          />
          
          {/* Индикатор загрузки */}
          {!imageLoaded && (
            <div className="image-loader">
              <div className="loader-spinner" />
            </div>
          )}
          
          {/* Timer progress bar */}
          <div className="timer-container">
            <div 
              key={timerKey} 
              className="timer-bar"
              style={{ animationDuration: `${DISPLAY_TIME}s` }}
            />
            <span className="timer-text">{timeLeft}с</span>
          </div>
          
          {currentQrUrl && (
            <div className="qr-container">
              <QRCodeSVG
                value={currentQrUrl}
                size={120}
                bgColor="#ffffff"
                fgColor="#000000"
                level="M"
              />
            </div>
          )}
          
          <div className="status-indicators">
            {queueLength > 0 && (
              <div className="queue-indicator">
                +{queueLength} новых
              </div>
            )}
            {isLooping && (
              <div className="loop-indicator">
                ↻ повтор
              </div>
            )}
          </div>

          {/* Navigation buttons */}
          <div className="nav-buttons">
            <button className="nav-btn nav-prev" onClick={() => window.goToPrev()}>
              ←
            </button>
            <button className="nav-btn nav-next" onClick={() => window.goToNext()}>
              →
            </button>
          </div>
        </div>
      ) : (
        <div className="monitor-waiting" />
      )}
    </div>
  );
}
