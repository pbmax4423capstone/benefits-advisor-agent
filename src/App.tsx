import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './store/appStore';
import Landing from './screens/Landing';
import Upload from './screens/Upload';
import Profile from './screens/Profile';
import ExtractionReview from './screens/ExtractionReview';
import PlanComparison from './screens/PlanComparison';
import Recommendation from './screens/Recommendation';
import QAChat from './screens/QAChat';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/upload" element={<Upload />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/extraction" element={<ExtractionReview />} />
          <Route path="/comparison" element={<PlanComparison />} />
          <Route path="/recommendation" element={<Recommendation />} />
          <Route path="/chat" element={<QAChat />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
