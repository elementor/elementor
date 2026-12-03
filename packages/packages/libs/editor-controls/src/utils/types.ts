export type ControlProps< TControlProps = unknown > = TControlProps & {
	context: {
		elementId: string;
	};
};

export type ControlVariant = 'default' | 'compact';
