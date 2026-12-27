import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import Loader from '../common/Loader.jsx';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, initialized } = useSelector(state => state.auth);
  const location = useLocation();

  const hasToken = !!localStorage.getItem('accessToken');
  if (!initialized) return <Loader text="Restoring your session..." />;

  if (!isAuthenticated && !hasToken) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  return children;
};

export default ProtectedRoute;
