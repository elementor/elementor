import { createLocation } from '@elementor/locations';

export type DefaultStylesHeaderProps = {
	tag: string;
};

export const {
	Slot: DefaultStylesHeaderSlot,
	inject: injectIntoDefaultStylesHeader,
	useInjections: useDefaultStylesHeaderInjections,
} = createLocation< DefaultStylesHeaderProps >();
