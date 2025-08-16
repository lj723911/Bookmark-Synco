import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Setting } from '../../utils/setting';
import './buttons.css';

const Options = () => {
  const [setting, setSetting] = useState<Setting | null>(null);

  useEffect(() => {
    const loadSetting = async () => {
      const loadedSetting = await Setting.build();
      setSetting(loadedSetting);
    };
    loadSetting();
  }, []);

  const handleSettingChange = async (newSetting: Setting) => {
    await newSetting.save();
    setSetting(newSetting);
  };

  if (!setting) {
    return <div>Loading...</div>;
  }

  return (
    <div className="my-4">
      <h1>Bookmark Sync 设置</h1>
      <p>设置功能已迁移到扩展弹窗中，请点击扩展图标进行设置。</p>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Options />);
}
  