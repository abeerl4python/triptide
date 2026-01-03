// LOGIN FORM HANDLER
if (document.getElementById('loginForm')) {
    const loginForm = document.getElementById('loginForm');
    
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const emailInput = document.getElementById('email');
        const passwordInput = document.getElementById('password');
        const submitBtn = loginForm.querySelector('.auth-btn');
        
        if (!emailInput || !passwordInput || !submitBtn) {
            console.error('Missing form elements');
            return;
        }
        
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        
        const existingError = document.querySelector('.error-message');
        if (existingError) existingError.remove();
        
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        
        try {
            const response = await fetch('/api/users/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Store user data AND token in localStorage
                localStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('token', data.token); // Store JWT token
                
                showSuccess('Login successful! Redirecting...');
                setTimeout(() => {
                    window.location.href = '../landing/index.html';
                }, 1500);
            } else {
                showError(data.error || 'Login failed. Please check your credentials.');
                submitBtn.classList.remove('loading');
                submitBtn.disabled = false;
            }
        } catch (error) {
            console.error('Login error:', error);
            showError('An error occurred. Please try again.');
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
        }
    });
}

// SIGNUP FORM HANDLER
if (document.getElementById('signupForm')) {
    const signupForm = document.getElementById('signupForm');
    
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const nameInput = document.getElementById('name');
        const emailInput = document.getElementById('email');
        const passwordInput = document.getElementById('password');
        const confirmPasswordInput = document.getElementById('confirmPassword');
        const submitBtn = signupForm.querySelector('.auth-btn');
        
        if (!nameInput || !emailInput || !passwordInput || !confirmPasswordInput || !submitBtn) {
            console.error('Missing form elements');
            return;
        }
        
        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;
        
        const existingError = document.querySelector('.error-message');
        if (existingError) existingError.remove();
        
        if (password !== confirmPassword) {
            showError('Passwords do not match!');
            return;
        }
        
        if (password.length < 6) {
            showError('Password must be at least 6 characters long!');
            return;
        }
        
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        
        try {
            const response = await fetch('/api/users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name, email, password })
            });
            
            const data = await response.json();
            
            if (response.ok) {
                // Store user data AND token
                localStorage.setItem('user', JSON.stringify(data.user));
                localStorage.setItem('token', data.token); // Store JWT token
                
                showSuccess('Account created successfully! Redirecting...');
                setTimeout(() => {
                    window.location.href = '/landing/index.html';
                }, 2000);
            } else {
                showError(data.error || 'Failed to create account. Please try again.');
                submitBtn.classList.remove('loading');
                submitBtn.disabled = false;
            }
        } catch (error) {
            console.error('Signup error:', error);
            showError('An error occurred. Please try again.');
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
        }
    });
}

// Helper functions 
function showError(message) {
    const form = document.getElementById('signupForm') || document.getElementById('loginForm');
    if (!form) return;
    
    let errorDiv = document.querySelector('.error-message');
    
    if (!errorDiv) {
        errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        form.insertBefore(errorDiv, form.firstChild);
    }
    
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 5000);
}

function showSuccess(message) {
    const form = document.getElementById('signupForm') || document.getElementById('loginForm');
    if (!form) return;
    
    let successDiv = document.querySelector('.success-message');
    
    if (!successDiv) {
        successDiv = document.createElement('div');
        successDiv.className = 'success-message';
        form.insertBefore(successDiv, form.firstChild);
    }
    
    successDiv.textContent = message;
    successDiv.classList.add('show');
}