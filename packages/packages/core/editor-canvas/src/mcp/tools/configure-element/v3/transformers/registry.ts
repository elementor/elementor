import { type V3WidgetTransformer } from '../types';
import { buttonV3Transformer } from './button';
import { containerV3Transformer } from './container';
import { headingV3Transformer } from './heading';
import { imageV3Transformer } from './image';
import { textEditorV3Transformer } from './text-editor';

const registry = new Map< string, V3WidgetTransformer >(
	[
		headingV3Transformer,
		buttonV3Transformer,
		textEditorV3Transformer,
		imageV3Transformer,
		containerV3Transformer,
	].map( ( transformer ) => [ transformer.widgetType, transformer ] )
);

export const getV3WidgetTransformer = ( widgetType: string ): V3WidgetTransformer | undefined => {
	return registry.get( widgetType );
};
