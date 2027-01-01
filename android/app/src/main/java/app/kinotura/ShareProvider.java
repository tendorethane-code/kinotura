package app.kinotura;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Files in cache/share, read only. The address is content://…share/<name>. */
public class ShareProvider extends ContentProvider {
    private File file(Uri uri) throws FileNotFoundException {
        String name = uri.getLastPathSegment();
        File dir = new File(getContext().getCacheDir(), "share");
        File f = new File(dir, name == null ? "" : name);
        // Nothing but a file that lies directly in that folder.
        if (name == null || !dir.equals(f.getParentFile()) || name.startsWith("..") || !f.isFile()) throw new FileNotFoundException();
        return f;
    }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(file(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri uri, String[] columns, String s, String[] a, String o) {
        try {
            File f = file(uri);
            String[] want = columns != null ? columns : new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
            MatrixCursor c = new MatrixCursor(want, 1);
            MatrixCursor.RowBuilder row = c.newRow();
            for (String k : want) row.add(OpenableColumns.DISPLAY_NAME.equals(k) ? f.getName() : OpenableColumns.SIZE.equals(k) ? f.length() : null);
            return c;
        } catch (FileNotFoundException e) {
            return null;
        }
    }
    @Override public String getType(Uri uri) { return MainActivity.typeOf(uri.getLastPathSegment()); }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
