import { AppearanceSwitch } from "./Appearance";
import { Menu as MenuIcon, X, Landmark, LogOut, Plus } from "lucide-react";
import { faBell, faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Badge, IconButton, Menu, MenuItem, Tooltip } from "@mui/material";
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { auth } from "../utils/authSession";
import {
  deleteNotification,
  deleteReadNotifications,
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../utils/notificationApi";
import { getUserProfile } from "../utils/userApi";

export function Brand() {
  return (
    <Link to="/" className="brand">
      <svg width="34" height="40" viewBox="0 0 34 40" aria-hidden="true">
        <path fill="#0052ff" d="M17 40C13 36 0 27 0 17a17 17 0 1 1 34 0c0 10-13 19-17 23Z" />
        <path fill="white" d="M8 22V13h4v9zm7 0V7h4v15zm7 0V11h4v11z" />
        <path d="M8 25h18" stroke="white" strokeWidth="2" />
      </svg>
      <span>
        Nagar <b>Nigraani</b>
      </span>
    </Link>
  );
}

const Navbar = () => {
  const { pathname } = useLocation();
  const [Visible, setVisible] = useState(false);
  const [User, setUser] = useState(null);
  const [Official, setOfficial] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [noticeError, setNoticeError] = useState("");
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const navigate = useNavigate();

  const isNotificationMenuOpen = Boolean(notificationAnchor);

  const loadNotifications = async () => {
    try {
      const result = await fetchMyNotifications({ unreadOnly: false, limit: 10 });
      setNoticeError("");
      setNotifications(result.notifications || []);
      setUnreadNotifications(result.unreadCount || 0);
    } catch (_error) {
      setNoticeError("Notifications could not be refreshed.");
    }
  };

  const handleLogout = () => {
    auth.signOut();
    setUser(null);
    navigate("/");
  };

  useEffect(() => {
    let unsubscribeProfile = null;

    const unsubscribe = auth.onAuthStateChanged((user) => {
      unsubscribeProfile?.();
      if (user) {
        setUser(user);
        unsubscribeProfile = getUserProfile(user.uid, (profileData) => {
          setUserProfile(profileData);
        });
        setOfficial(user.role === "official");
        loadNotifications();
      } else {
        setUser(null);
        setUserProfile(null);
        setOfficial(false);
        setNotifications([]);
        setUnreadNotifications(0);
      }
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!User) return undefined;

    const intervalId = setInterval(() => {
      loadNotifications();
    }, 30000);

    return () => clearInterval(intervalId);
  }, [User]);

  const openNotificationMenu = (event) => {
    setNotificationAnchor(event.currentTarget);
    loadNotifications();
  };

  const closeNotificationMenu = () => {
    setNotificationAnchor(null);
  };

  const onMarkNotificationRead = async (notificationId) => {
    try {
      await markNotificationRead(notificationId);
      await loadNotifications();
    } catch (_error) {
      setNoticeError("Could not update notifications. Try again.");
    }
  };

  const onMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      await loadNotifications();
    } catch (_error) {
      setNoticeError("Could not update notifications. Try again.");
    }
  };

  const onDeleteNotification = async (notificationId) => {
    try {
      await deleteNotification(notificationId);
      await loadNotifications();
    } catch (_error) {
      setNoticeError("Could not update notifications. Try again.");
    }
  };

  const onDeleteReadNotifications = async () => {
    try {
      await deleteReadNotifications();
      await loadNotifications();
    } catch (_error) {
      setNoticeError("Could not update notifications. Try again.");
    }
  };

  const home = pathname === "/";
  const dashboard = Official ? "/official-dashboard" : "/citizen-dashboard";
  const loggedOutLinks = (
    <>
      <a href="/#categories">Categories</a>
      <a href="/#how">How it works</a>
      <a href="/#faq">FAQ</a>
    </>
  );
  return (
    <header className="topbar">
      <div className="wrap bar-inner">
        <Brand />
        <nav className="wide-nav" aria-label="Main navigation">
          {User ? (
            <>
              <Link to={dashboard}>Dashboard</Link>
              {Official && <a href="#queue">Work queue</a>}
              {!Official && <Link to="/track-complaints">My reports</Link>}
            </>
          ) : home ? (
            loggedOutLinks
          ) : (
            <Link to="/">Back to home</Link>
          )}
        </nav>
        <div className="bar-actions">
          <AppearanceSwitch />
          {User ? (
            <>
              {!Official && (
                <Link className="primary wide-nav" to="/report">
                  <Plus size={18} />
                  New report
                </Link>
              )}
              {!Official && <span className="points-mini">{userProfile?.points ?? 0} pts</span>}
              <Tooltip title="Notifications">
                <IconButton aria-label="Notifications" onClick={openNotificationMenu}>
                  <Badge badgeContent={unreadNotifications} color="error">
                    <FontAwesomeIcon icon={faBell} />
                  </Badge>
                </IconButton>
              </Tooltip>

              <Menu
                anchorEl={notificationAnchor}
                open={isNotificationMenuOpen}
                onClose={closeNotificationMenu}
                PaperProps={{ className: "notice-panel", style: { width: 376, maxHeight: 450 } }}
              >
                <div className="notice-title">
                  Notifications <span>{unreadNotifications} unread</span>
                </div>
                {noticeError && (
                  <p role="alert">
                    {noticeError} <button onClick={loadNotifications}>Retry</button>
                  </p>
                )}
                <div className="flex gap-2 px-3 py-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    disabled={unreadNotifications === 0}
                    className="text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white text-slate-700 disabled:opacity-50"
                  >
                    Mark all as read
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteReadNotifications}
                    className="text-xs font-semibold px-2 py-1 rounded border border-rose-300 bg-rose-50 text-rose-700"
                  >
                    Delete read
                  </button>
                </div>
                {noticeError && notifications.length === 0 ? null : notifications.length === 0 ? (
                  <MenuItem dense disabled>
                    No notifications
                  </MenuItem>
                ) : (
                  notifications.map((item) => (
                    <MenuItem
                      key={item._id}
                      data-unread={!item.readAt}
                      dense
                      onClick={() => onMarkNotificationRead(item._id)}
                      style={{
                        whiteSpace: "normal",
                        alignItems: "flex-start",
                        fontWeight: item.readAt ? 400 : 700,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <div>
                          <div>{item.message}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>
                            {new Date(item.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label="Delete notification"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDeleteNotification(item._id);
                          }}
                          className="text-rose-600 hover:text-rose-700 p-1 rounded"
                        >
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      </div>
                    </MenuItem>
                  ))
                )}
              </Menu>
              <button className="wide-nav" onClick={handleLogout}>
                <LogOut size={17} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link className="wide-nav" to="/official-login">
                <Landmark size={17} /> Official login
              </Link>
              <Link
                className="primary"
                to={
                  (pathname === "/citizen-login" ? "/register" : "/citizen-login") +
                  window.location.search
                }
              >
                {pathname === "/citizen-login" ? "Register" : "Citizen login"}
              </Link>
            </>
          )}
          <button
            className="burger"
            aria-label="Toggle navigation"
            aria-expanded={Visible}
            onClick={() => setVisible(!Visible)}
          >
            {Visible ? <X /> : <MenuIcon />}
          </button>
        </div>
      </div>
      {Visible && (
        <nav className="mobile-links" aria-label="Mobile navigation" onClick={() => setVisible(false)}>
          {User ? (
            <>
              <Link to={dashboard}>Dashboard</Link>
              {!Official && (
                <>
                  <Link to="/report">New report</Link>
                  <Link to="/track-complaints">My reports</Link>
                </>
              )}
              <button onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              {loggedOutLinks}
              <Link to="/official-login">Official login</Link>
              <Link to="/register">Create account</Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
