import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { ref, onValue, set, remove } from 'firebase/database';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import './App.css';

// Основные секции резюме
const resumeSections = {
  personal: '👤 Личные данные',
  education: '🎓 Образование', 
  experience: '💼 Опыт работы',
  skills: '🛠️ Навыки',
  projects: '📁 Проекты',
  languages: '🌐 Языки',
  preview: '👁️ Предпросмотр'
};

function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('personal');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [touchStart, setTouchStart] = useState(null);
  
  // Данные резюме
  const [resumeData, setResumeData] = useState({
    personal: {
      fullName: '',
      position: '',
      email: '',
      phone: '',
      location: '',
      about: ''
    },
    education: [],
    experience: [],
    skills: [],
    projects: [],
    languages: []
  });

  // Функция загрузки резюме из Firebase
  const loadResume = (uid) => {
    console.log('Loading resume for user:', uid);
    const resumeRef = ref(db, 'resumes/' + uid);
    
    onValue(resumeRef, (snapshot) => {
      const data = snapshot.val();
      console.log('Loaded data from Firebase:', data);
      
      if (data) {
        setResumeData(data);
      } else {
        // Если данных нет, устанавливаем пустые значения
        setResumeData({
          personal: { fullName: '', position: '', email: '', phone: '', location: '', about: '' },
          education: [],
          experience: [],
          skills: [],
          projects: [],
          languages: []
        });
      }
    }, (error) => {
      console.error('Error loading resume:', error);
    });
  };

  // Расчет прогресса заполнения
  const calculateProgress = () => {
    let progress = 0;
    const totalSections = 6;
    
    if (resumeData.personal?.fullName && resumeData.personal?.position && resumeData.personal?.email) {
      progress += 1;
    }
    if (resumeData.education?.length > 0) progress += 1;
    if (resumeData.experience?.length > 0) progress += 1;
    if (resumeData.skills?.length > 0) progress += 1;
    if (resumeData.projects?.length > 0) progress += 1;
    if (resumeData.languages?.length > 0) progress += 1;
    
    return Math.round((progress / totalSections) * 100);
  };

  const progress = calculateProgress();

  // Мобильные жесты
  const handleSwipe = (direction) => {
    const sections = Object.keys(resumeSections);
    const currentIndex = sections.indexOf(activeTab);
    
    if (direction === 'left' && currentIndex < sections.length - 1) {
      setActiveTab(sections[currentIndex + 1]);
    } else if (direction === 'right' && currentIndex > 0) {
      setActiveTab(sections[currentIndex - 1]);
    }
  };

  const onTouchStart = (e) => {
    setTouchStart(e.touches[0].clientX);
  };

  const onTouchEnd = (e) => {
    if (!touchStart) return;
    
    const touchEnd = e.changedTouches[0].clientX;
    const diff = touchStart - touchEnd;
    
    if (Math.abs(diff) > 50) {
      if (diff > 0) {
        handleSwipe('left');
      } else {
        handleSwipe('right');
      }
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        console.log('User logged in:', u.uid);
        loadResume(u.uid);
      } else {
        console.log('No user logged in');
      }
    });

    return () => unsubscribe();
  }, []);

  const handleAuth = async (e) => {
    e.preventDefault();
    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      alert('Ошибка: ' + err.message);
    }
  };

  const saveResume = async () => {
    try {
      if (!user) {
        alert('Пожалуйста, войдите в аккаунт для сохранения');
        return;
      }

      const resumeRef = ref(db, 'resumes/' + user.uid);
      await set(resumeRef, resumeData);
      console.log('Resume saved to Firebase');
      alert('Резюме успешно сохранено!');
    } catch (error) {
      console.error('Error saving resume:', error);
      alert('Ошибка при сохранении резюме: ' + error.message);
    }
  };

  const updateSectionData = (section, data) => {
    setResumeData(prev => ({
      ...prev,
      [section]: data
    }));
  };

  const addItem = (section, newItem) => {
    setResumeData(prev => ({
      ...prev,
      [section]: [...(prev[section] || []), newItem]
    }));
  };

  const removeItem = (section, index) => {
    setResumeData(prev => ({
      ...prev,
      [section]: (prev[section] || []).filter((_, i) => i !== index)
    }));
  };

  const exportToPDF = async () => {
    try {
      alert('Начинаем генерацию PDF... Это может занять несколько секунд.');
      
      const resumeElement = document.createElement('div');
      resumeElement.className = 'resume-pdf-export';
      resumeElement.style.cssText = `
        position: fixed;
        left: -9999px;
        top: 0;
        width: 210mm;
        min-height: 297mm;
        padding: 20mm;
        background: white;
        color: black;
        font-family: 'Arial', sans-serif;
        line-height: 1.4;
        font-size: 14px;
      `;

      resumeElement.innerHTML = generateResumeHTML();
      document.body.appendChild(resumeElement);

      await new Promise(resolve => setTimeout(resolve, 1000));

      const canvas = await html2canvas(resumeElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgWidth, imgHeight);
      
      document.body.removeChild(resumeElement);
      
      const fileName = `${resumeData.personal?.fullName || 'resume'}_резюме.pdf`;
      pdf.save(fileName);
      
      alert('PDF успешно создан и скачан!');
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Ошибка при генерации PDF. Пожалуйста, попробуйте еще раз.');
    }
  };

  const generateResumeHTML = () => {
    const { personal, education, experience, skills, projects, languages } = resumeData;
    
    return `
      <div class="resume-pdf-content">
        <header class="resume-header-pdf" style="border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 30px;">
          <h1 style="font-size: 28px; margin: 0 0 5px 0; color: #1f2937; font-weight: bold;">${personal?.fullName || 'Иванов Иван Иванович'}</h1>
          <h2 style="font-size: 18px; margin: 0 0 15px 0; color: #3b82f6; font-weight: 600;">${personal?.position || 'Frontend разработчик'}</h2>
          <div style="display: flex; flex-wrap: wrap; gap: 15px; font-size: 14px; justify-content: center;">
            ${personal?.email ? `<div>📧 ${personal.email}</div>` : ''}
            ${personal?.phone ? `<div>📱 ${personal.phone}</div>` : ''}
            ${personal?.location ? `<div>📍 ${personal.location}</div>` : ''}
          </div>
        </header>

        ${personal?.about ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">О СЕБЕ</h3>
            <p style="font-size: 14px; line-height: 1.5;">${personal.about}</p>
          </section>
        ` : ''}

        ${education?.length > 0 ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">ОБРАЗОВАНИЕ</h3>
            ${education.map(edu => `
              <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                  <strong style="font-size: 14px;">${edu.institution}</strong>
                  <span style="font-size: 12px; color: #6b7280;">${edu.period}</span>
                </div>
                <div style="font-size: 13px; color: #3b82f6; margin-bottom: 5px;">${edu.degree}</div>
                ${edu.description ? `<p style="font-size: 12px; line-height: 1.4;">${edu.description}</p>` : ''}
              </div>
            `).join('')}
          </section>
        ` : ''}

        ${experience?.length > 0 ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">ОПЫТ РАБОТЫ</h3>
            ${experience.map(exp => `
              <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                  <strong style="font-size: 14px;">${exp.position}</strong>
                  <span style="font-size: 12px; color: #6b7280;">${exp.period}</span>
                </div>
                <div style="font-size: 13px; color: #3b82f6; margin-bottom: 8px;">${exp.company}</div>
                ${exp.description ? `<p style="font-size: 12px; line-height: 1.4; white-space: pre-line;">${exp.description}</p>` : ''}
              </div>
            `).join('')}
          </section>
        ` : ''}

        ${skills?.length > 0 ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">НАВЫКИ</h3>
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
              ${skills.map(skill => `
                <span style="font-size: 12px; background: #f3f4f6; padding: 4px 8px; border-radius: 4px; border: 1px solid #e5e7eb;">
                  ${skill.name} ${skill.level !== 'intermediate' ? `(${getSkillLevelText(skill.level)})` : ''}
                </span>
              `).join('')}
            </div>
          </section>
        ` : ''}

        ${projects?.length > 0 ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">ПРОЕКТЫ</h3>
            ${projects.map(project => `
              <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                  <strong style="font-size: 14px;">${project.name}</strong>
                  ${project.period ? `<span style="font-size: 12px; color: #6b7280;">${project.period}</span>` : ''}
                </div>
                ${project.technologies ? `<div style="font-size: 12px; margin-bottom: 5px;"><strong>Технологии:</strong> ${project.technologies}</div>` : ''}
                ${project.description ? `<p style="font-size: 12px; line-height: 1.4;">${project.description}</p>` : ''}
                ${project.link ? `<div style="font-size: 12px;"><strong>Ссылка:</strong> ${project.link}</div>` : ''}
              </div>
            `).join('')}
          </section>
        ` : ''}

        ${languages?.length > 0 ? `
          <section style="margin-bottom: 25px;">
            <h3 style="font-size: 16px; color: #1f2937; border-bottom: 1px solid #e5e7eb; padding-bottom: 5px; margin-bottom: 10px; font-weight: 600; text-transform: uppercase;">ЯЗЫКИ</h3>
            <div style="display: flex; flex-wrap: wrap; gap: 15px;">
              ${languages.map(lang => `
                <span style="font-size: 13px;">
                  <strong>${lang.name}</strong>: ${getLanguageLevelText(lang.level)}
                </span>
              `).join('')}
            </div>
          </section>
        ` : ''}
      </div>
    `;
  };

  const logout = () => {
    signOut(auth);
  };

  // Вспомогательные функции для отображения уровней
  const getSkillLevelText = (level) => {
    const levels = {
      beginner: 'Начальный',
      intermediate: 'Средний',
      advanced: 'Продвинутый',
      expert: 'Эксперт'
    };
    return levels[level] || level;
  };

  const getLanguageLevelText = (level) => {
    const levels = {
      beginner: 'A1 - Начальный',
      elementary: 'A2 - Элементарный',
      intermediate: 'B1 - Средний',
      upper_intermediate: 'B2 - Выше среднего',
      advanced: 'C1 - Продвинутый',
      proficient: 'C2 - Владение в совершенстве',
      native: 'Родной'
    };
    return levels[level] || level;
  };

  // Если пользователь не авторизован
  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <div className="app-logo">
            <div className="logo-emoji">📄</div>
            <h1>ResumeBuilder</h1>
            <p>Создай идеальное резюме</p>
          </div>
          
          <form onSubmit={handleAuth} className="auth-form">
            <div className="input-group">
              <label>Email</label>
              <input 
                type="email" 
                value={email} 
                onChange={e => setEmail(e.target.value)} 
                placeholder="your@email.com"
                required 
              />
            </div>
            
            <div className="input-group">
              <label>Пароль</label>
              <input 
                type="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                placeholder="Минимум 6 символов"
                required 
                minLength="6"
              />
            </div>
            
            <button type="submit" className="auth-button">
              {isLogin ? 'Войти в аккаунт' : 'Создать аккаунт'}
            </button>
          </form>
          
          <button 
            onClick={() => setIsLogin(!isLogin)} 
            className="switch-auth"
          >
            {isLogin ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={`app ${darkMode ? 'dark' : ''}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <header className="header">
        <div className="header-content">
          <div className="brand">
            <span className="logo">📄</span>
            <h1>ResumeBuilder</h1>
            <div className="progress-bar" style={{
              marginLeft: '15px',
              background: '#e5e7eb',
              borderRadius: '10px',
              height: '6px',
              width: '100px',
              overflow: 'hidden'
            }}>
              <div style={{
                background: '#10b981',
                height: '100%',
                width: `${progress}%`,
                transition: 'width 0.3s ease'
              }}></div>
            </div>
            <span style={{fontSize: '12px', color: '#6b7280', marginLeft: '5px'}}>
              {progress}%
            </span>
          </div>
          
          <div className="header-actions">
            <button 
              onClick={() => setDarkMode(!darkMode)} 
              className="icon-button"
              title="Сменить тему"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>
            
            <button 
              onClick={saveResume} 
              className="icon-button"
              title="Сохранить резюме"
            >
              💾
            </button>
            
            <button 
              onClick={exportToPDF} 
              className="icon-button"
              title="Экспорт в PDF"
            >
              📄
            </button>
            
            <div className="user-menu">
              <button 
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="user-button"
              >
                👤 {user.email.split('@')[0]}
              </button>
              
              {isMenuOpen && (
                <div className="dropdown-menu">
                  <button onClick={logout} className="menu-item">
                    🚪 Выйти
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav className="navigation">
        {Object.entries(resumeSections).map(([key, title]) => (
          <button 
            key={key}
            className={`nav-button ${activeTab === key ? 'active' : ''}`}
            onClick={() => setActiveTab(key)}
          >
            {title}
          </button>
        ))}
      </nav>

      <main className="main-content">
        <div className="resume-container">
          {activeTab === 'personal' && (
            <PersonalSection 
              data={resumeData.personal}
              onChange={(data) => updateSectionData('personal', data)}
            />
          )}
          
          {activeTab === 'education' && (
            <EducationSection 
              items={resumeData.education || []}
              onAdd={(item) => addItem('education', item)}
              onRemove={(index) => removeItem('education', index)}
            />
          )}
          
          {activeTab === 'experience' && (
            <ExperienceSection 
              items={resumeData.experience || []}
              onAdd={(item) => addItem('experience', item)}
              onRemove={(index) => removeItem('experience', index)}
            />
          )}
          
          {activeTab === 'skills' && (
            <SkillsSection 
              items={resumeData.skills || []}
              onAdd={(item) => addItem('skills', item)}
              onRemove={(index) => removeItem('skills', index)}
            />
          )}
          
          {activeTab === 'projects' && (
            <ProjectsSection 
              items={resumeData.projects || []}
              onAdd={(item) => addItem('projects', item)}
              onRemove={(index) => removeItem('projects', index)}
            />
          )}
          
          {activeTab === 'languages' && (
            <LanguagesSection 
              items={resumeData.languages || []}
              onAdd={(item) => addItem('languages', item)}
              onRemove={(index) => removeItem('languages', index)}
            />
          )}
          
          {activeTab === 'preview' && (
            <PreviewSection 
              resumeData={resumeData}
              onExportToPDF={exportToPDF}
              getSkillLevelText={getSkillLevelText}
              getLanguageLevelText={getLanguageLevelText}
            />
          )}
        </div>
      </main>
    </div>
  );
}

// Компонент для личных данных
const PersonalSection = ({ data, onChange }) => {
  const updateField = (field, value) => {
    onChange({
      ...data,
      [field]: value
    });
  };

  return (
    <div className="section-card">
      <h2>👤 Личные данные</h2>
      <div className="form-grid">
        <div className="input-group">
          <label>ФИО *</label>
          <input 
            type="text" 
            value={data?.fullName || ''}
            onChange={e => updateField('fullName', e.target.value)}
            placeholder="Иванов Иван Иванович"
          />
        </div>
        
        <div className="input-group">
          <label>Должность *</label>
          <input 
            type="text" 
            value={data?.position || ''}
            onChange={e => updateField('position', e.target.value)}
            placeholder="Frontend разработчик"
          />
        </div>
        
        <div className="input-group">
          <label>Email *</label>
          <input 
            type="email" 
            value={data?.email || ''}
            onChange={e => updateField('email', e.target.value)}
            placeholder="ivanov@example.com"
          />
        </div>
        
        <div className="input-group">
          <label>Телефон</label>
          <input 
            type="tel" 
            value={data?.phone || ''}
            onChange={e => updateField('phone', e.target.value)}
            placeholder="+7 (999) 999-99-99"
          />
        </div>
        
        <div className="input-group">
          <label>Местоположение</label>
          <input 
            type="text" 
            value={data?.location || ''}
            onChange={e => updateField('location', e.target.value)}
            placeholder="Москва, Россия"
          />
        </div>
        
        <div className="input-group full-width">
          <label>О себе</label>
          <textarea 
            value={data?.about || ''}
            onChange={e => updateField('about', e.target.value)}
            placeholder="Кратко опишите ваши профессиональные качества и цели..."
            rows="4"
          />
        </div>
      </div>
    </div>
  );
};

// Компонент для образования
const EducationSection = ({ items, onAdd, onRemove }) => {
  const [newItem, setNewItem] = useState({
    institution: '',
    degree: '',
    period: '',
    description: ''
  });

  const handleAdd = () => {
    if (!newItem.institution.trim() || !newItem.degree.trim()) {
      alert('Заполните учебное заведение и степень');
      return;
    }
    onAdd(newItem);
    setNewItem({ institution: '', degree: '', period: '', description: '' });
  };

  const updateNewItem = (field, value) => {
    setNewItem(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <div className="section-card">
      <h2>🎓 Образование</h2>
      
      <div className="add-item-form">
        <h3>Добавить образование</h3>
        <div className="form-grid">
          <div className="input-group">
            <label>Учебное заведение *</label>
            <input
              type="text"
              value={newItem.institution}
              onChange={e => updateNewItem('institution', e.target.value)}
              placeholder="Московский Государственный Университет"
            />
          </div>
          
          <div className="input-group">
            <label>Степень/Специальность *</label>
            <input
              type="text"
              value={newItem.degree}
              onChange={e => updateNewItem('degree', e.target.value)}
              placeholder="Бакалавр компьютерных наук"
            />
          </div>
          
          <div className="input-group">
            <label>Период обучения</label>
            <input
              type="text"
              value={newItem.period}
              onChange={e => updateNewItem('period', e.target.value)}
              placeholder="2018-2022"
            />
          </div>
          
          <div className="input-group full-width">
            <label>Описание</label>
            <textarea
              value={newItem.description}
              onChange={e => updateNewItem('description', e.target.value)}
              placeholder="Курсовые работы, достижения, средний балл..."
              rows="3"
            />
          </div>
        </div>
        <button onClick={handleAdd} className="add-button">
          ➕ Добавить образование
        </button>
      </div>

      <div className="items-list">
        <h3>Образование ({items.length})</h3>
        {items.length === 0 ? (
          <p className="no-items">Пока нет записей об образовании</p>
        ) : (
          items.map((item, index) => (
            <div key={index} className="item-card">
              <div className="item-content">
                <div className="item-header">
                  <strong>{item.institution}</strong>
                  <span className="period">{item.period}</span>
                </div>
                <div className="degree">{item.degree}</div>
                {item.description && (
                  <p className="description">{item.description}</p>
                )}
              </div>
              <button 
                onClick={() => onRemove(index)}
                className="delete-button-small"
                title="Удалить"
              >
                🗑️
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// Компонент для опыта работы
const ExperienceSection = ({ items, onAdd, onRemove }) => {
  const [newItem, setNewItem] = useState({
    company: '',
    position: '',
    period: '',
    description: ''
  });

  const handleAdd = () => {
    if (!newItem.company.trim() || !newItem.position.trim()) {
      alert('Заполните компанию и должность');
      return;
    }
    onAdd(newItem);
    setNewItem({ company: '', position: '', period: '', description: '' });
  };

  const updateNewItem = (field, value) => {
    setNewItem(prev => ({
      ...prev,
      [field]: value
    }));
  };

  return (
    <div className="section-card">
      <h2>💼 Опыт работы</h2>
      
      <div className="add-item-form">
        <h3>Добавить место работы</h3>
        <div className="form-grid">
          <div className="input-group">
            <label>Компания *</label>
            <input
              type="text"
              value={newItem.company}
              onChange={e => updateNewItem('company', e.target.value)}
              placeholder="Название компании"
            />
          </div>
          
          <div className="input-group">
            <label>Должность *</label>
            <input
              type="text"
              value={newItem.position}
              onChange={e => updateNewItem('position', e.target.value)}
              placeholder="Должность"
            />
          </div>
          
          <div className="input-group">
            <label>Период работы</label>
            <input
              type="text"
              value={newItem.period}
              onChange={e => updateNewItem('period', e.target.value)}
              placeholder="Март 2020 - настоящее время"
            />
          </div>
          
          <div className="input-group full-width">
            <label>Обязанности и достижения</label>
            <textarea
              value={newItem.description}
              onChange={e => updateNewItem('description', e.target.value)}
              placeholder="Опишите ваши обязанности, проекты и достижения..."
              rows="4"
            />
          </div>
        </div>
        <button onClick={handleAdd} className="add-button">
          ➕ Добавить опыт работы
        </button>
      </div>

      <div className="items-list">
        <h3>Места работы ({items.length})</h3>
        {items.length === 0 ? (
          <p className="no-items">Пока нет записей об опыте работы</p>
        ) : (
          items.map((item, index) => (
            <div key={index} className="item-card experience-card">
              <div className="item-content">
                <div className="experience-header">
                  <strong>{item.position}</strong>
                  <span className="company-name">{item.company}</span>
                  <span className="work-period">{item.period}</span>
                </div>
                {item.description && (
                  <div className="experience-description">
                    {item.description}
                  </div>
                )}
              </div>
              <button 
                onClick={() => onRemove(index)}
                className="delete-button-small"
                title="Удалить"
              >
                🗑️
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// Компонент для навыков
const SkillsSection = ({ items, onAdd, onRemove }) => {
  const [newSkill, setNewSkill] = useState({
    name: '',
    level: 'intermediate',
    category: 'technical'
  });

  const skillCategories = {
    technical: 'Технические',
    soft: 'Гибкие навыки',
    language: 'Языки',
    other: 'Другие'
  };

  const skillLevels = {
    beginner: 'Начальный',
    intermediate: 'Средний', 
    advanced: 'Продвинутый',
    expert: 'Эксперт'
  };

  const handleAdd = () => {
    if (!newSkill.name.trim()) {
      alert('Введите название навыка');
      return;
    }
    onAdd(newSkill);
    setNewSkill({ name: '', level: 'intermediate', category: 'technical' });
  };

  return (
    <div className="section-card">
      <h2>🛠️ Навыки</h2>
      
      <div className="add-item-form">
        <h3>Добавить навык</h3>
        <div className="form-grid">
          <div className="input-group">
            <label>Навык *</label>
            <input
              type="text"
              value={newSkill.name}
              onChange={e => setNewSkill(prev => ({ ...prev, name: e.target.value }))}
              placeholder="JavaScript, React..."
            />
          </div>
          
          <div className="input-group">
            <label>Категория</label>
            <select 
              value={newSkill.category}
              onChange={e => setNewSkill(prev => ({ ...prev, category: e.target.value }))}
            >
              {Object.entries(skillCategories).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          
          <div className="input-group">
            <label>Уровень</label>
            <select 
              value={newSkill.level}
              onChange={e => setNewSkill(prev => ({ ...prev, level: e.target.value }))}
            >
              {Object.entries(skillLevels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <button onClick={handleAdd} className="add-button">
          ➕ Добавить навык
        </button>
      </div>

      <div className="items-list">
        <h3>Список навыков ({items.length})</h3>
        {items.length === 0 ? (
          <p className="no-items">Пока нет добавленных навыков</p>
        ) : (
          <div className="skills-grid">
            {items.map((skill, index) => (
              <div key={index} className="skill-card">
                <div className="skill-info">
                  <span className="skill-name">{skill.name}</span>
                  <span className="skill-level">{skillLevels[skill.level]}</span>
                  <span className="skill-category">{skillCategories[skill.category]}</span>
                </div>
                <button 
                  onClick={() => onRemove(index)}
                  className="delete-button-small"
                  title="Удалить"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Компонент для проектов
const ProjectsSection = ({ items, onAdd, onRemove }) => {
  const [newItem, setNewItem] = useState({
    name: '',
    period: '',
    description: '',
    technologies: '',
    link: ''
  });

  const handleAdd = () => {
    if (!newItem.name.trim()) {
      alert('Введите название проекта');
      return;
    }
    onAdd(newItem);
    setNewItem({ name: '', period: '', description: '', technologies: '', link: '' });
  };

  const updateNewItem = (field, value) => {
    setNewItem(prev => ({
      ...prev,
      [field]: value
    }));
  };
return (
  <div className="section-card">
    <h2>📁 Проекты</h2>
    
    <div className="add-item-form">
      <h3>Добавить проект</h3>
      <div className="form-grid">
        <div className="input-group">
          <label>Название проекта *</label>
          <input
            type="text"
            value={newItem.name}
            onChange={e => updateNewItem('name', e.target.value)}
            placeholder="Корпоративный портал"
          />
        </div>
        
        <div className="input-group">
          <label>Период</label>
          <input
            type="text"
            value={newItem.period}
            onChange={e => updateNewItem('period', e.target.value)}
            placeholder="Январь 2023 - Март 2023"
          />
        </div>
        
        <div className="input-group full-width">
          <label>Технологии</label>
          <input
            type="text"
            value={newItem.technologies}
            onChange={e => updateNewItem('technologies', e.target.value)}
            placeholder="React, Node.js, MongoDB..."
          />
        </div>
        
        <div className="input-group">
          <label>Ссылка</label>
          <input
            type="url"
            value={newItem.link}
            onChange={e => updateNewItem('link', e.target.value)}
            placeholder="https://example.com"
          />
        </div>
        
        <div className="input-group full-width">
          <label>Описание проекта</label>
          <textarea
            value={newItem.description}
            onChange={e => updateNewItem('description', e.target.value)}
            placeholder="Опишите проект, вашу роль и достижения..."
            rows="4"
          />
        </div>
      </div>
      <button onClick={handleAdd} className="add-button">
        ➕ Добавить проект
      </button>
    </div>

    <div className="items-list">
      <h3>Проекты ({items.length})</h3>
      {items.length === 0 ? (
        <p className="no-items">Пока нет добавленных проектов</p>
      ) : (
        items.map((project, index) => (
          <div key={index} className="item-card project-card">
            <div className="item-content">
              <div className="project-header">
                <strong>{project.name}</strong>
                {project.period && <span className="project-period">{project.period}</span>}
              </div>
              {project.technologies && (
                <div className="project-technologies">
                  <strong>Технологии:</strong> {project.technologies}
                </div>
              )}
              {project.description && (
                <div className="project-description">
                  {project.description}
                </div>
              )}
              {project.link && (
                <div className="project-link">
                  <strong>Ссылка:</strong> <a href={project.link} target="_blank" rel="noopener noreferrer">{project.link}</a>
                </div>
              )}
            </div>
            <button 
              onClick={() => onRemove(index)}
              className="delete-button-small"
              title="Удалить"
            >
              🗑️
            </button>
          </div>
        ))
      )}
    </div>
  </div>
);
};

// Компонент для языков
const LanguagesSection = ({ items, onAdd, onRemove }) => {
  const [newLanguage, setNewLanguage] = useState({
    name: '',
    level: 'intermediate'
  });

  const languageLevels = {
    beginner: 'A1 - Начальный',
    elementary: 'A2 - Элементарный',
    intermediate: 'B1 - Средний',
    upper_intermediate: 'B2 - Выше среднего',
    advanced: 'C1 - Продвинутый',
    proficient: 'C2 - Владение в совершенстве',
    native: 'Родной'
  };

  const handleAdd = () => {
    if (!newLanguage.name.trim()) {
      alert('Введите язык');
      return;
    }
    onAdd(newLanguage);
    setNewLanguage({ name: '', level: 'intermediate' });
  };

  return (
    <div className="section-card">
      <h2>🌐 Языки</h2>
      
      <div className="add-item-form">
        <h3>Добавить язык</h3>
        <div className="form-grid">
          <div className="input-group">
            <label>Язык *</label>
            <input
              type="text"
              value={newLanguage.name}
              onChange={e => setNewLanguage(prev => ({ ...prev, name: e.target.value }))}
              placeholder="Английский, Китайский..."
            />
          </div>
          
          <div className="input-group">
            <label>Уровень владения</label>
            <select 
              value={newLanguage.level}
              onChange={e => setNewLanguage(prev => ({ ...prev, level: e.target.value }))}
            >
              {Object.entries(languageLevels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </div>
        <button onClick={handleAdd} className="add-button">
          ➕ Добавить язык
        </button>
      </div>

      <div className="items-list">
        <h3>Языки ({items.length})</h3>
        {items.length === 0 ? (
          <p className="no-items">Пока нет добавленных языков</p>
        ) : (
          <div className="languages-list">
            {items.map((language, index) => (
              <div key={index} className="language-card">
                <div className="language-info">
                  <span className="language-name">{language.name}</span>
                  <span className="language-level">{languageLevels[language.level]}</span>
                </div>
                <button 
                  onClick={() => onRemove(index)}
                  className="delete-button-small"
                  title="Удалить"
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// Компонент предварительного просмотра
const PreviewSection = ({ resumeData, onExportToPDF, getSkillLevelText, getLanguageLevelText }) => {
  const { personal, education, experience, skills, projects, languages } = resumeData;

  return (
    <div className="section-card">
      <div className="preview-header">
        <h2>👁️ Предпросмотр резюме</h2>
        <button onClick={onExportToPDF} className="add-button">
          📄 Экспорт в PDF
        </button>
      </div>
      
      <div className="resume-preview">
        <div 
          className="resume-paper"
          style={{
            borderLeft: '4px solid #3b82f6'
          }}
        >
          <div className="resume-content">
            {/* Заголовок с личной информацией */}
            <header className="resume-header">
              <h1 className="resume-name">{personal?.fullName || 'Иванов Иван Иванович'}</h1>
              <h2 className="resume-position">{personal?.position || 'Frontend разработчик'}</h2>
              <div className="contact-info">
                {personal?.email && <div className="contact-item">📧 {personal.email}</div>}
                {personal?.phone && <div className="contact-item">📱 {personal.phone}</div>}
                {personal?.location && <div className="contact-item">📍 {personal.location}</div>}
              </div>
            </header>

            {/* О себе */}
            {personal?.about && (
              <section className="resume-section">
                <h3 className="section-title">О СЕБЕ</h3>
                <p className="section-content">{personal.about}</p>
              </section>
            )}

            {/* Образование */}
            {education?.length > 0 && (
              <section className="resume-section">
                <h3 className="section-title">ОБРАЗОВАНИЕ</h3>
                <div className="section-content">
                  {education.map((edu, index) => (
                    <div key={index} className="education-item">
                      <div className="item-header">
                        <strong className="institution">{edu.institution}</strong>
                        <span className="period">{edu.period}</span>
                      </div>
                      <div className="degree">{edu.degree}</div>
                      {edu.description && <p className="description">{edu.description}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Опыт работы */}
            {experience?.length > 0 && (
              <section className="resume-section">
                <h3 className="section-title">ОПЫТ РАБОТЫ</h3>
                <div className="section-content">
                  {experience.map((exp, index) => (
                    <div key={index} className="experience-item">
                      <div className="item-header">
                        <strong className="position">{exp.position}</strong>
                        <span className="period">{exp.period}</span>
                      </div>
                      <div className="company">{exp.company}</div>
                      {exp.description && (
                        <p className="description" style={{whiteSpace: 'pre-line'}}>
                          {exp.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Навыки */}
            {skills?.length > 0 && (
              <section className="resume-section">
                <h3 className="section-title">НАВЫКИ</h3>
                <div className="skills-grid-preview">
                  {skills.map((skill, index) => (
                    <div key={index} className="skill-tag">
                      {skill.name}
                      {skill.level !== 'intermediate' && (
                        <span className="skill-level"> ({getSkillLevelText(skill.level)})</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Проекты */}
            {projects?.length > 0 && (
              <section className="resume-section">
                <h3 className="section-title">ПРОЕКТЫ</h3>
                <div className="section-content">
                  {projects.map((project, index) => (
                    <div key={index} className="project-item">
                      <div className="item-header">
                        <strong className="project-name">{project.name}</strong>
                        {project.period && <span className="period">{project.period}</span>}
                      </div>
                      {project.technologies && (
                        <div className="technologies">
                          <strong>Технологии:</strong> {project.technologies}
                        </div>
                      )}
                      {project.description && <p className="description">{project.description}</p>}
                      {project.link && (
                        <div className="project-link">
                          <strong>Ссылка:</strong>{' '}
                          <a href={project.link} target="_blank" rel="noopener noreferrer">
                            {project.link}
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Языки */}
            {languages?.length > 0 && (
              <section className="resume-section">
                <h3 className="section-title">ЯЗЫКИ</h3>
                <div className="languages-list-preview">
                  {languages.map((lang, index) => (
                    <div key={index} className="language-item">
                      <span className="language-name">{lang.name}</span>
                      <span className="language-level"> - {getLanguageLevelText(lang.level)}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Сообщение если данных мало */}
            {!personal?.fullName && education?.length === 0 && experience?.length === 0 && skills?.length === 0 && (
              <div style={{padding: '40px', textAlign: 'center', color: '#6b7280'}}>
                <p style={{fontSize: '16px', marginBottom: '10px'}}>✏️ Заполните разделы чтобы увидеть полное резюме</p>
                <p style={{fontSize: '14px'}}>Начните с личных данных, затем добавьте образование, опыт работы и навыки</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Вспомогательные функции для отображения уровней
const getSkillLevelText = (level) => {
  const levels = {
    beginner: 'Начальный',
    intermediate: 'Средний',
    advanced: 'Продвинутый',
    expert: 'Эксперт'
  };
  return levels[level] || level;
};

const getLanguageLevelText = (level) => {
  const levels = {
    beginner: 'A1 - Начальный',
    elementary: 'A2 - Элементарный',
    intermediate: 'B1 - Средний',
    upper_intermediate: 'B2 - Выше среднего',
    advanced: 'C1 - Продвинутый',
    proficient: 'C2 - Владение в совершенстве',
    native: 'Родной'
  };
  return levels[level] || level;
};

export default App;