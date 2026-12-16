// When the AI Assistant (Angie SDK) experiment is active, the product must not say "Angie".
export const shouldUseAiWording = () => !! window.elementorAgentsReadyConfig?.scanner?.isAiInPanelsActive;
