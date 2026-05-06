import { doc, getDoc, setDoc, Firestore } from 'firebase/firestore';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const getDriveAccessToken = async (db?: Firestore, forcePrompt = false) => {
  // 1. Try to get from Firestore first if db is provided
  if (db) {
    try {
      const driveDoc = await getDoc(doc(db, 'settings', 'google_drive'));
      if (driveDoc.exists()) {
        const data = driveDoc.data();
        
        // If we have an access token that is still valid, use it
        if (data.token && data.expiry && Date.now() < data.expiry && !forcePrompt) {
          return { token: data.token, email: data.email || 'unknown' };
        }

        // If we have a refresh token, try to get a new access token
        if (data.refresh_token && !forcePrompt) {
          try {
            const response = await fetch('/api/auth/google/refresh', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: data.refresh_token })
            });
            if (response.ok) {
              const { access_token } = await response.json();
              const expiryTime = Date.now() + 3500000;
              
              // Update Firestore with new access token
              await setDoc(doc(db, 'settings', 'google_drive'), {
                token: access_token,
                expiry: expiryTime,
                updatedAt: Date.now()
              }, { merge: true });

              return { token: access_token, email: data.email || 'unknown' };
            }
          } catch (refreshError) {
            console.error('Error refreshing Drive token:', refreshError);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching Drive token from Firestore:', error);
    }
  }

  // 2. Try to get from localStorage (legacy/fallback)
  const cachedToken = localStorage.getItem('drive_token');
  const expiry = localStorage.getItem('drive_token_expiry');
  const cachedEmail = localStorage.getItem('drive_email');
  if (cachedToken && expiry && Date.now() < parseInt(expiry) && !forcePrompt) {
    return { token: cachedToken, email: cachedEmail || 'unknown' };
  }

  // 3. If no valid token, we need to initiate the OAuth flow
  // This will be handled by the UI calling a new function connectGoogleDrive
  throw new Error('GOOGLE_DRIVE_NOT_CONNECTED');
};

export const connectGoogleDrive = async (db: Firestore): Promise<{ token: string, email: string }> => {
  return new Promise(async (resolve, reject) => {
    try {
      const response = await fetch('/api/auth/google/url');
      if (!response.ok) throw new Error('Failed to get auth URL');
      const { url } = await response.json();

      const authWindow = window.open(url, 'google_drive_auth', 'width=600,height=700');
      if (!authWindow) {
        throw new Error('Popup blocked. Please allow popups for this site.');
      }

      const handleMessage = async (event: MessageEvent) => {
        if (event.data?.type === 'GOOGLE_DRIVE_AUTH_SUCCESS') {
          window.removeEventListener('message', handleMessage);
          const { tokens } = event.data;
          
          // Get user email
          const userInfoResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokens.access_token}` }
          });
          const userInfo = await userInfoResponse.json();
          const email = userInfo.email || 'unknown';

          const expiryTime = Date.now() + (tokens.expiry_date ? tokens.expiry_date - Date.now() : 3500000);

          // Save to Firestore
          await setDoc(doc(db, 'settings', 'google_drive'), {
            key: 'google_drive', // Add key for easier listening
            token: tokens.access_token,
            refresh_token: tokens.refresh_token, // This is the "permanent" part
            expiry: expiryTime,
            email,
            updatedAt: Date.now()
          }, { merge: true });

          // Also save to localStorage for immediate use
          localStorage.setItem('drive_token', tokens.access_token);
          localStorage.setItem('drive_token_expiry', expiryTime.toString());
          localStorage.setItem('drive_email', email);

          resolve({ token: tokens.access_token, email });
        }
      };

      window.addEventListener('message', handleMessage);
    } catch (error) {
      reject(error);
    }
  });
};

export const disconnectDrive = async (db?: Firestore) => {
  localStorage.removeItem('drive_token');
  localStorage.removeItem('drive_token_expiry');
  localStorage.removeItem('drive_email');
  if (db) {
    try {
      await setDoc(doc(db, 'settings', 'google_drive'), {
        token: null,
        refresh_token: null,
        expiry: null,
        email: null,
        updatedAt: Date.now()
      }, { merge: true });
    } catch (error) {
      console.error('Error disconnecting Drive in Firestore:', error);
    }
  }
};

const fetchWithTimeout = async (url: string, options: any, timeout = 30000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Please check your internet connection.');
    }
    throw error;
  }
};

export const uploadToGoogleDrive = async (accessToken: string, fileName: string, data: any) => {
  const metadata = {
    name: fileName,
    mimeType: 'application/json',
  };

  const boundary = '-------314159265358979323846';
  const delimiter = "\r\n--" + boundary + "\r\n";
  const close_delim = "\r\n--" + boundary + "--";

  const contentType = "multipart/related; boundary=" + boundary;
  const metadataPart = 'Content-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(metadata);
  const dataPart = 'Content-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(data);

  const body = delimiter + metadataPart + delimiter + dataPart + close_delim;

  const response = await fetchWithTimeout('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType,
    },
    body: body,
  });

  if (!response.ok) {
    let errorMessage = 'Failed to upload to Google Drive';
    let errorCode = 'DRIVE_UPLOAD_FAILED';
    try {
      const error = await response.json();
      console.error('Drive upload error:', error);
      if (response.status === 401) {
        localStorage.removeItem('drive_token');
        localStorage.removeItem('drive_token_expiry');
        errorMessage = 'Google Drive session expired. Please re-authenticate.';
        errorCode = 'DRIVE_SESSION_EXPIRED';
      } else if (error.error?.message) {
        if (error.error.message.includes('Google Drive API has not been used') || error.error.message.includes('disabled')) {
          errorMessage = 'Google Drive API is disabled in your Firebase project. Please enable it in Google Cloud Console to use this feature.';
          errorCode = 'DRIVE_API_DISABLED';
        } else {
          errorMessage = `Drive Error: ${error.error.message}`;
        }
      }
    } catch (e) {
      console.error('Failed to parse Drive error response');
    }
    const finalError = new Error(errorMessage) as any;
    finalError.code = errorCode;
    throw finalError;
  }

  return await response.json();
};

export const listBackupsFromGoogleDrive = async (accessToken: string) => {
  const response = await fetchWithTimeout('https://www.googleapis.com/drive/v3/files?q=mimeType="application/json" and name contains "bakery_backup"&orderBy=createdTime desc&pageSize=1000', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to list files from Google Drive');
  }

  const data = await response.json();
  return data.files;
};

export const checkDriveApiStatus = async (accessToken: string) => {
  try {
    const response = await fetchWithTimeout('https://www.googleapis.com/drive/v3/about?fields=user', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    
    if (!response.ok) {
      const error = await response.json();
      if (error.error?.message?.includes('Google Drive API has not been used') || error.error?.message?.includes('disabled')) {
        return { status: 'disabled', message: error.error.message };
      }
      return { status: 'error', message: error.error?.message || 'Unknown error' };
    }
    return { status: 'ok' };
  } catch (error: any) {
    return { status: 'error', message: error.message };
  }
};

export const downloadFromGoogleDrive = async (accessToken: string, fileId: string) => {
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to download file from Google Drive');
  }

  return await response.json();
};

export const deleteFileFromGoogleDrive = async (accessToken: string, fileId: string) => {
  const response = await fetchWithTimeout(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok && response.status !== 404) {
    throw new Error('Failed to delete file from Google Drive');
  }
};
