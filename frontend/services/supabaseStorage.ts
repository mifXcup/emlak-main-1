import { supabase } from './supabase';

type UploadOptions = {
  bucket: string;
  path: string;
  fileUri: string;
  contentType?: string;
};

export async function uploadFileToSupabaseStorage(options: UploadOptions) {
  const { bucket, path, fileUri, contentType } = options;

  const fileResponse = await fetch(fileUri);
  const arrayBuffer = await fileResponse.arrayBuffer();

  const { error } = await supabase.storage.from(bucket).upload(path, arrayBuffer, {
    contentType: contentType || 'application/octet-stream',
    upsert: false,
  });

  if (error) throw error;

  const { data: publicData } = supabase.storage.from(bucket).getPublicUrl(path);

  return {
    path,
    publicUrl: publicData.publicUrl,
  };
}
