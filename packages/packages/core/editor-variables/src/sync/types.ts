export type ExtendedWindow = Window & {
	elementor: {
		config: {
			supported_size_units: string[];
		};
	};
};
