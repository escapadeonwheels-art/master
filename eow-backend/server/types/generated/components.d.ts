import type { Schema, Struct } from '@strapi/strapi';

export interface FoundersFounder extends Struct.ComponentSchema {
  collectionName: 'components_founders_founders';
  info: {
    displayName: 'Founder';
  };
  attributes: {
    avatar: Schema.Attribute.Media<'images' | 'files' | 'videos' | 'audios'>;
    biodata: Schema.Attribute.Blocks;
    name: Schema.Attribute.String;
    role: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'founders.founder': FoundersFounder;
    }
  }
}
