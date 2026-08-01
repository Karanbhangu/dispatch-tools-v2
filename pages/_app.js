const tryUnlock = async () => {
    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: passwordInput })
        });

        if (res.ok) {
            const storedName = localStorage.getItem("dispatcher_name");
            
            // Look for custom welcome message, fallback to small default message
            const customWelcome = localStorage.getItem("dispatch_welcome");
            const finalMessage = customWelcome ? customWelcome : "Welcome to Dispatch Pro";
            
            const defaultLanding = localStorage.getItem("dispatch_landing") || "/";

            if (storedName) {
                loadPreferences();
                setIsAuthenticated(true);
                
                // Triggers exactly upon opening / logging in
                toast.success(finalMessage);
                
                if (router.pathname !== defaultLanding) {
                    router.push(defaultLanding);
                }
            } else {
                setShowNamePrompt(true);
            }
        } else {
            toast.error("Invalid PIN. Please try again.");
            setPasswordInput("");
        }
    } catch (error) {
        toast.error("Server connection error.");
    }
  };
