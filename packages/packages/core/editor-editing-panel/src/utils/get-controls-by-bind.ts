import { type Control, type ControlItem } from '@elementor/editor-elements';

export function getControlsByBind( controls: ControlItem[] ): Record< string, Control > {
	return iterateControls( controls ).reduce(
		( controlsByBind: Record< string, Control >, control ) => ( {
			...controlsByBind,
			[ control.value.bind ]: control,
		} ),
		{}
	);
}

function iterateControls( controls: ControlItem[] ): Control[] {
	return controls
		.map( ( control ) => {
			if ( control.type === 'control' && 'bind' in control.value ) {
				return control;
			}

			if ( control.type === 'section' ) {
				return iterateControls( control.value.items );
			}

			return null;
		} )
		.filter( Boolean )
		.flat() as Control[];
}
