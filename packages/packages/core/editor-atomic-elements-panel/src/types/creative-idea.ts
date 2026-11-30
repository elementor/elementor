export type CreativeIdea = {
	description: string;
	id: string;
	previewUrl: string;
	prompt: string;
	title: string;
};

export type CreativeCatalog = {
	ideas: CreativeIdea[];
};
