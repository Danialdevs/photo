import { useState, useEffect, useRef } from 'react';

export default function Admin() {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);
  const channelRef = useRef(null);

  const fetchPhotos = async () => {
    try {
      const res = await fetch('/api/photos?includeDisplayed=true');
      const data = await res.json();
      setPhotos(data.sort((a, b) => b.id - a.id)); // Новые сверху
    } catch (err) {
      console.error('Failed to fetch photos:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Разрешаем скролл на странице админки
    document.body.classList.add('admin-page');
    
    // Создаём канал для связи с монитором
    channelRef.current = new BroadcastChannel('phoyo-monitor');
    
    return () => {
      document.body.classList.remove('admin-page');
      channelRef.current?.close();
    };
  }, []);

  useEffect(() => {
    fetchPhotos();
    // Автообновление каждые 3 секунды
    const interval = setInterval(fetchPhotos, 3000);
    return () => clearInterval(interval);
  }, []);

  // Управление монитором
  const sendToMonitor = (command) => {
    channelRef.current?.postMessage(command);
  };

  // Показать конкретное фото на мониторе
  const showPhotoOnMonitor = (photo) => {
    channelRef.current?.postMessage({ type: 'show', photo });
  };

  const deletePhoto = async (id) => {
    if (!confirm('Удалить это фото?')) return;
    
    setDeleting(id);
    try {
      const res = await fetch(`/api/photos/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setPhotos(photos.filter(p => p.id !== id));
      } else {
        alert('Ошибка удаления');
      }
    } catch (err) {
      alert('Ошибка: ' + err.message);
    } finally {
      setDeleting(null);
    }
  };

  const deleteAll = async () => {
    if (!confirm('Удалить ВСЕ фото? Это действие нельзя отменить!')) return;
    
    setLoading(true);
    try {
      const res = await fetch('/api/photos', { method: 'DELETE' });
      if (res.ok) {
        setPhotos([]);
      } else {
        alert('Ошибка удаления');
      }
    } catch (err) {
      alert('Ошибка: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-container">
      <header className="admin-header">
        <h1 className="admin-title">Админ-панель</h1>
        <div className="admin-actions">
          {/* Управление монитором */}
          <div className="monitor-controls">
            <button 
              onClick={() => sendToMonitor('prev')} 
              className="admin-btn admin-btn-nav"
              title="Предыдущее фото"
            >
              ← Назад
            </button>
            <button 
              onClick={() => sendToMonitor('next')} 
              className="admin-btn admin-btn-nav admin-btn-primary"
              title="Следующее фото"
            >
              Вперёд →
            </button>
          </div>
          
          <span className="admin-divider">|</span>
          
          <span className="admin-count">{photos.length} фото</span>
          <button onClick={fetchPhotos} className="admin-btn">
            🔄 Обновить
          </button>
          {photos.length > 0 && (
            <button onClick={deleteAll} className="admin-btn admin-btn-danger">
              🗑️ Удалить все
            </button>
          )}
        </div>
      </header>

      {loading ? (
        <div className="admin-loading">Загрузка...</div>
      ) : photos.length === 0 ? (
        <div className="admin-empty">Нет фотографий</div>
      ) : (
        <div className="admin-grid">
          {photos.map((photo) => (
            <div key={photo.id} className="admin-card">
              <div 
                className="admin-image-container"
                onClick={() => showPhotoOnMonitor(photo)}
                title="Нажми чтобы показать на мониторе"
              >
                <img 
                  src={photo.public_url} 
                  alt={`Photo ${photo.id}`}
                  className="admin-image"
                />
                <div className="admin-overlay">
                  <span className="admin-show-label">▶ Показать</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deletePhoto(photo.id);
                  }}
                  disabled={deleting === photo.id}
                  className="admin-delete-btn-corner"
                >
                  {deleting === photo.id ? '...' : '✕'}
                </button>
              </div>
              <div className="admin-card-info">
                <span className="admin-card-id">#{photo.id}</span>
                <span className={`admin-card-status ${photo.displayed ? '' : 'pending'}`}>
                  {photo.displayed ? '✓ показано' : '⏳ в очереди'}
                </span>
              </div>
              {photo.style && (
                <div className="admin-card-style">
                  🎨 {photo.style.replace(/_/g, ' ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
