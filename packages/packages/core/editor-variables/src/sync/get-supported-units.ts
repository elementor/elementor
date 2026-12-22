import { type ExtendedWindow } from './types';

export const getSupportedUnits = () => {
	const extendedWindow = window as unknown as ExtendedWindow;

	return extendedWindow.elementor?.config?.supported_size_units ?? [];
};
