import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import Loader from '../common/Loader.jsx';

const RoleRoute = ({ children, roles }) => {
  const { user, initialized } = useSelector(state => state.auth);

  const hasToken = !!localStorage.getItem('accessToken');

  if (!initialized) return <Loader text="Restoring your session..." />;

  if (!hasToken) {
    return <Navigate to="/login" replace />;
  }

  if (user && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default RoleRoute;
