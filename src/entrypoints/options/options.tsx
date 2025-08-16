import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Container } from 'react-bootstrap';
import { Setting } from '../../utils/setting';
import { WebDAVSettings } from './components/WebDAVSettings';
import 'bootstrap/dist/css/bootstrap.min.css';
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
    <Container className="my-4">
      <h1>Bookmark Sync 设置</h1>
      <WebDAVSettings setting={setting} onChange={handleSettingChange} />
    </Container>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Options />);
}
  