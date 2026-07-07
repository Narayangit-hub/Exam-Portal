import { Routes, Route, Navigate } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import { useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import ExamEditor from './pages/ExamEditor.jsx';
import TakeExam from './pages/TakeExam.jsx';
import ExamResults from './pages/ExamResults.jsx';
import QuestionBank from './pages/QuestionBank.jsx';
import StudentBank from './pages/StudentBank.jsx';
import Analytics from './pages/Analytics.jsx';
import ReviewAttempt from './pages/ReviewAttempt.jsx';

function Private({ children, role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();
  return (
    <>
      <Nav />
      <div className="container">
        <Routes>
          <Route path="/" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<Private><Dashboard /></Private>} />
          <Route path="/bank" element={<Private role="teacher"><QuestionBank /></Private>} />
          <Route path="/practice" element={<Private role="student"><StudentBank /></Private>} />
          <Route path="/exams/:id/edit" element={<Private role="teacher"><ExamEditor /></Private>} />
          <Route path="/exams/:id/results" element={<Private role="teacher"><ExamResults /></Private>} />
          <Route path="/exams/:id/analytics" element={<Private role="teacher"><Analytics /></Private>} />
          <Route path="/exams/:id/take" element={<Private role="student"><TakeExam /></Private>} />
          <Route path="/attempts/:id/review" element={<Private><ReviewAttempt /></Private>} />
          <Route path="*" element={<div>Not found</div>} />
        </Routes>
      </div>
    </>
  );
}
