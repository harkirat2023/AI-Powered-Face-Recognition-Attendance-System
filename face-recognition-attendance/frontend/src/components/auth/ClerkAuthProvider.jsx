import React, { createContext, useContext, useState, useEffect } from "react";
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton, useUser, useAuth } from "@clerk/clerk-react";
import { setClerkTokenProvider } from "../../lib/api";

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || "";

const MockAuthContext = createContext(null);

export function useProfessorAuth() {
  const mock = useContext(MockAuthContext);
  if (mock) {
    return mock;
  }

  // If Clerk is loaded
  try {
    const { user, isLoaded } = useUser();
    const { getToken, signOut } = useAuth();

    useEffect(() => {
      if (getToken) {
        setClerkTokenProvider(getToken);
      }
    }, [getToken]);

    return {
      isLoaded,
      isSignedIn: !!user,
      userId: user?.id || "prof_default",
      name: user?.fullName || `${user?.firstName || "Professor"} ${user?.lastName || ""}`.trim(),
      email: user?.primaryEmailAddress?.emailAddress || "professor@university.edu",
      avatarUrl: user?.imageUrl || null,
      signOut: () => signOut?.(),
      isClerkActive: true,
    };
  } catch {
    return {
      isLoaded: true,
      isSignedIn: true,
      userId: "prof_default_demo",
      name: "Dr. Harkirat Singh",
      email: "harkirat@university.edu",
      avatarUrl: null,
      signOut: () => {},
      isClerkActive: false,
    };
  }
}

export function ClerkAuthWrapper({ children }) {
  const [devUser, setDevUser] = useState(() => ({
    userId: localStorage.getItem("visionmark_prof_id") || "prof_harkirat_1",
    name: localStorage.getItem("visionmark_prof_name") || "Dr. Harkirat Singh",
    email: "harkirat@university.edu",
    avatarUrl: null,
  }));

  useEffect(() => {
    localStorage.setItem("visionmark_prof_id", devUser.userId);
    localStorage.setItem("visionmark_prof_name", devUser.name);
  }, [devUser]);

  if (CLERK_PUBLISHABLE_KEY && CLERK_PUBLISHABLE_KEY.startsWith("pk_")) {
    return (
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
        {children}
      </ClerkProvider>
    );
  }

  // Resilient dev provider when Clerk key is not yet set in .env
  const mockValue = {
    isLoaded: true,
    isSignedIn: true,
    ...devUser,
    setDevUser: (newUser) => setDevUser(newUser),
    signOut: () => {
      alert("Signed out (Dev Mode). Switch professor profile in the top-right menu.");
    },
    isClerkActive: false,
  };

  return (
    <MockAuthContext.Provider value={mockValue}>
      {children}
    </MockAuthContext.Provider>
  );
}
